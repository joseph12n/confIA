import { Pool, type QueryResultRow } from "pg";

declare global {
  var __confiaPgPool: Pool | undefined;
}

export function isDatabaseConfigured(): boolean {
  return Boolean(
    process.env.DATABASE_URL && process.env.DATABASE_URL.trim().length > 0
  );
}

function shouldUseSsl(connectionString: string): boolean {
  const lower = connectionString.toLowerCase();
  if (lower.includes("sslmode=disable")) {
    return false;
  }
  if (lower.includes("sslmode=require")) {
    return true;
  }
  // Neon, Supabase y Azure PostgreSQL requieren SSL; Docker local (localhost / 127.0.0.1 / @postgres:) no.
  const isLocalHost =
    lower.includes("localhost") ||
    lower.includes("127.0.0.1") ||
    lower.includes("@postgres:");
  return !isLocalHost;
}

export function getPool(): Pool {
  if (!isDatabaseConfigured()) {
    throw new Error("DATABASE_URL no está configurada en el entorno.");
  }

  if (!globalThis.__confiaPgPool) {
    const connectionString = process.env.DATABASE_URL!.trim();
    globalThis.__confiaPgPool = new Pool({
      connectionString,
      ssl: shouldUseSsl(connectionString)
        ? { rejectUnauthorized: false }
        : undefined,
      max: 10,
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 5_000,
    });
  }

  return globalThis.__confiaPgPool;
}

export async function query<T extends QueryResultRow = QueryResultRow>(
  text: string,
  params: unknown[] = []
): Promise<T[]> {
  const pool = getPool();
  const result = await pool.query<T>(text, params);
  return result.rows;
}
