/**
 * PostgreSQL local de desarrollo (sin Docker ni instalación en el sistema).
 *
 * Arranca un clúster persistente con los binarios de `embedded-postgres` y
 * crea la base `confia` si no existe. Pensado para probar el login real de
 * punta a punta en local (`pnpm db:dev` en una terminal y `pnpm dev` en otra).
 *
 * No se usa en producción ni en CI: allí manda `DATABASE_URL` (Neon/Supabase).
 */
import { config as loadEnv } from "dotenv";
import { existsSync, mkdirSync } from "node:fs";
import path from "node:path";
import EmbeddedPostgres from "embedded-postgres";

// Mismas variables que usa Next en desarrollo (`.env.local` primero).
loadEnv({ path: ".env.local" });
loadEnv();

const dataDir = path.resolve(process.env.DEV_DB_DIR ?? ".dev-db/postgres");
const port = Number(process.env.DEV_DB_PORT ?? 5432);
const user = process.env.DEV_DB_USER ?? "confia";
const database = process.env.DEV_DB_NAME ?? "confia";

// Sin contraseña por defecto: el secreto vive en .env.local, nunca en el código.
const password = process.env.POSTGRES_PASSWORD?.trim() ?? "";
if (password.length === 0) {
  throw new Error(
    "Define POSTGRES_PASSWORD en .env.local (ver .env.example) antes de arrancar el clúster local."
  );
}

mkdirSync(path.dirname(dataDir), { recursive: true });

const pg = new EmbeddedPostgres({
  databaseDir: dataDir,
  port,
  user,
  password,
  persistent: true,
  autoRehydrateSymlinks: true,
  // UTF8 explícito: en Windows el initdb por defecto toma la página de códigos
  // del sistema (WIN1252) y rompe tildes/guiones largos del contenido en español.
  initdbFlags: ["--encoding=UTF8", "--locale=C"],
  onLog: (message: string) => console.log(`[postgres] ${message}`),
  onError: (error: unknown) => console.error(`[postgres] ${String(error)}`),
});

async function ensureDatabase(): Promise<void> {
  const client = pg.getPgClient("postgres");
  await client.connect();
  try {
    const existing = await client.query(
      "SELECT 1 FROM pg_database WHERE datname = $1",
      [database]
    );
    if (existing.rowCount === 0) {
      await client.query(`CREATE DATABASE "${database}"`);
      console.log(`[postgres] base "${database}" creada`);
    }
  } finally {
    await client.end();
  }
}

async function main(): Promise<void> {
  const isInitialised = existsSync(path.join(dataDir, "PG_VERSION"));

  if (!isInitialised) {
    console.log(`[postgres] inicializando clúster en ${dataDir}`);
    await pg.initialise();
  }

  await pg.start();
  await ensureDatabase();

  console.log(
    `[postgres] listo en postgresql://${user}:***@localhost:${port}/${database}`
  );
  console.log("[postgres] Ctrl+C para detenerlo (los datos se conservan).");

  let stopping = false;
  const shutdown = async (signal: string) => {
    if (stopping) return;
    stopping = true;
    console.log(`\n[postgres] deteniendo (${signal})...`);
    try {
      await pg.stop();
    } finally {
      process.exit(0);
    }
  };

  process.on("SIGINT", () => void shutdown("SIGINT"));
  process.on("SIGTERM", () => void shutdown("SIGTERM"));

  // Mantiene vivo el proceso mientras el clúster esté en marcha.
  await new Promise<void>(() => undefined);
}

main().catch(async (error: unknown) => {
  console.error("[postgres] no se pudo arrancar:", error);
  try {
    await pg.stop();
  } catch {
    // el clúster pudo no haber arrancado
  }
  process.exit(1);
});
