/**
 * Siembra las cuentas de demostración (una por rol) para probar el login real.
 *
 * - Lee `DEMO_USER_PASSWORD` (nunca se escribe una contraseña en el código).
 * - Reescribe el hash y el alias en cada ejecución: el entorno queda
 *   reproducible aunque alguien haya cambiado la contraseña desde la interfaz.
 * - Se niega a ejecutarse en producción.
 *
 * Uso: `pnpm db:demo-users` (después de `pnpm db:schema` y `pnpm db:seed`).
 */
import { config as loadEnv } from "dotenv";
loadEnv({ path: ".env.local" });
loadEnv();

import { getAuthConfig } from "../src/lib/auth/config";
import { DEMO_ACCOUNTS } from "../src/lib/auth/demo-accounts";
import {
  hashDocument,
  hashPassword,
  isValidDocument,
} from "../src/lib/auth/password";
import { getPool } from "../src/lib/db";

async function main(): Promise<void> {
  if (process.env.NEXT_PUBLIC_APP_ENV === "production") {
    throw new Error("Las cuentas demo no se siembran en producción.");
  }

  const config = getAuthConfig();
  if (!config) {
    throw new Error(
      "Faltan JWT_SECRET o AUTH_PEPPER válidos (mínimo 32 caracteres). No se sembró nada."
    );
  }

  const password = process.env.DEMO_USER_PASSWORD?.trim() ?? "";
  if (password.length < 8) {
    throw new Error(
      "Define DEMO_USER_PASSWORD (mínimo 8 caracteres) en .env.local antes de sembrar las cuentas demo."
    );
  }

  const invalid = DEMO_ACCOUNTS.filter((user) => !isValidDocument(user.document));
  if (invalid.length > 0) {
    throw new Error(
      `Documentos demo inválidos: ${invalid.map((user) => user.document).join(", ")}`
    );
  }

  const pool = getPool();
  const { rows: entityRows } = await pool.query<{ id: string; slug: string }>(
    "SELECT id, slug FROM entities"
  );
  const entityBySlug = new Map(entityRows.map((row) => [row.slug, row.id]));

  const prepared = await Promise.all(
    DEMO_ACCOUNTS.map(async (user) => {
      let entityId: string | null = null;
      if (user.entitySlug) {
        entityId = entityBySlug.get(user.entitySlug) ?? null;
        if (!entityId) {
          throw new Error(
            `La entidad "${user.entitySlug}" no existe. Ejecuta antes pnpm db:seed.`
          );
        }
      }
      const passwordHash = await hashPassword(password);
      return { user, entityId, passwordHash };
    })
  );

  await Promise.all(
    prepared.map(({ user, entityId, passwordHash }) =>
      pool.query(
        `INSERT INTO users (document_hash, password_hash, display_alias, entity_id, role, must_change_password)
         VALUES ($1, $2, $3, $4, $5, FALSE)
         ON CONFLICT (document_hash) DO UPDATE
           SET password_hash = EXCLUDED.password_hash,
               display_alias = EXCLUDED.display_alias,
               entity_id = EXCLUDED.entity_id,
               role = EXCLUDED.role,
               must_change_password = FALSE,
               updated_at = NOW()`,
        [
          hashDocument(user.document, config.pepper),
          passwordHash,
          user.displayAlias,
          entityId,
          user.role,
        ]
      )
    )
  );

  console.log("Cuentas de demostración listas (rol · documento · alias):");
  for (const user of DEMO_ACCOUNTS) {
    console.log(`  ${user.role.padEnd(11)} · ${user.document} · ${user.displayAlias}`);
  }
  console.log("La contraseña es la de DEMO_USER_PASSWORD en .env.local.");

  await pool.end();
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exit(1);
});
