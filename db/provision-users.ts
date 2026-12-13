import "dotenv/config";
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { getAuthConfig } from "../src/lib/auth/config";
import type { UserRole } from "../src/lib/auth/jwt";
import {
  generateTemporaryPassword,
  hashDocument,
  hashPassword,
  isValidDocument,
} from "../src/lib/auth/password";
import { getPool } from "../src/lib/db";
import { insertProvisionedUsers } from "../src/lib/repository";

interface ProvisionInput {
  document: string;
  displayAlias: string;
  entitySlug?: string | null;
  role: UserRole;
}

interface PreparedUser extends ProvisionInput {
  entityId: string | null;
  documentHash: string;
}

const DEFAULT_INPUT = "db/users.input.json";
const DEFAULT_OUTPUT = "db/users.output.local.json";
const ROLES = new Set<UserRole>(["server", "entity_lead", "admin"]);

function parseEntries(raw: string): ProvisionInput[] {
  const parsed: unknown = JSON.parse(raw);
  if (!Array.isArray(parsed) || parsed.length === 0) {
    throw new Error("El archivo de entrada debe ser un arreglo con al menos un usuario.");
  }
  return parsed as ProvisionInput[];
}

async function main(): Promise<void> {
  const [inputArg, outputArg] = process.argv.slice(2);
  const inputPath = path.resolve(inputArg ?? DEFAULT_INPUT);
  const outputPath = path.resolve(outputArg ?? DEFAULT_OUTPUT);

  const config = getAuthConfig();
  if (!config) {
    throw new Error(
      "Faltan AUTH_PEPPER o JWT_SECRET válidos (mínimo 32 caracteres). No se aprovisionó nada."
    );
  }

  const entries = parseEntries(await readFile(inputPath, "utf8"));

  const pool = getPool();
  const { rows: entityRows } = await pool.query<{ id: string; slug: string }>(
    "SELECT id, slug FROM entities"
  );
  const entityBySlug = new Map(entityRows.map((row) => [row.slug, row.id]));

  const prepared: PreparedUser[] = [];
  const problems: string[] = [];

  for (const [index, entry] of entries.entries()) {
    const label = `registro ${index + 1}`;

    if (!isValidDocument(entry.document ?? "")) {
      problems.push(`${label}: documento inválido (6 a 10 dígitos).`);
      continue;
    }
    if (!ROLES.has(entry.role)) {
      problems.push(`${label}: rol inválido (server, entity_lead o admin).`);
      continue;
    }
    if (!entry.displayAlias?.trim()) {
      problems.push(`${label}: alias visible vacío.`);
      continue;
    }

    let entityId: string | null = null;
    if (entry.entitySlug) {
      entityId = entityBySlug.get(entry.entitySlug) ?? null;
      if (!entityId) {
        problems.push(`${label}: la entidad "${entry.entitySlug}" no existe.`);
        continue;
      }
    }

    prepared.push({
      ...entry,
      displayAlias: entry.displayAlias.trim(),
      entityId,
      documentHash: hashDocument(entry.document.trim(), config.pepper),
    });
  }

  if (problems.length > 0) {
    console.error(problems.join("\n"));
  }

  const withPasswords = await Promise.all(
    prepared.map(async (user) => {
      const password = generateTemporaryPassword();
      return {
        document: user.document.trim(),
        displayAlias: user.displayAlias,
        role: user.role,
        entityId: user.entityId,
        documentHash: user.documentHash,
        password,
        passwordHash: await hashPassword(password),
      };
    })
  );

  const insertedHashes = await insertProvisionedUsers(
    withPasswords.map((user) => ({
      documentHash: user.documentHash,
      passwordHash: user.passwordHash,
      displayAlias: user.displayAlias,
      entityId: user.entityId,
      role: user.role,
    }))
  );
  const insertedSet = new Set(insertedHashes);

  const created = withPasswords
    .filter((user) => insertedSet.has(user.documentHash))
    .map((user) => ({
      document: user.document,
      displayAlias: user.displayAlias,
      role: user.role,
      temporaryPassword: user.password,
    }));

  await writeFile(outputPath, `${JSON.stringify(created, null, 2)}\n`, {
    mode: 0o600,
  });

  console.log(
    `Aprovisionados ${created.length} de ${entries.length} usuarios. Siguen igual los ya existentes.`
  );
  if (created.length > 0) {
    console.log(
      `Contraseñas temporales escritas en ${path.relative(process.cwd(), outputPath)} (ignorado por git).`
    );
  }

  await pool.end();
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exit(1);
});
