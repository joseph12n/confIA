import "dotenv/config";
import fs from "node:fs";
import path from "node:path";
import {
  DEMO_ACCOUNTS,
  hashDocument,
  hashPassword,
} from "../src/lib/auth";
import { getPool } from "../src/lib/db";
import {
  buildSeedSessions,
  SEED_ENTITIES,
  SEED_SCENARIOS,
} from "../src/lib/seed-data";

async function main() {
  const args = new Set(process.argv.slice(2));
  const schemaOnly = args.has("--schema-only");
  const reset = args.has("--reset");

  const databaseUrl = process.env.DATABASE_URL?.trim();
  if (!databaseUrl) {
    console.error(
      "Error: DATABASE_URL no está configurada. Crea un archivo .env basado en .env.example."
    );
    process.exit(1);
  }

  const pool = getPool();

  try {
    const schemaPath = path.resolve(process.cwd(), "db/schema.sql");
    const schemaSql = fs.readFileSync(schemaPath, "utf8");

    console.log("1/3 Aplicando db/schema.sql...");
    await pool.query(schemaSql);

    if (schemaOnly) {
      console.log("Esquema aplicado correctamente (--schema-only).");
      return;
    }

    if (reset) {
      console.log("2/3 Limpiando tablas existentes (--reset)...");
      await pool.query(
        "TRUNCATE TABLE practice_sessions, users, scenarios, entities RESTART IDENTITY CASCADE;"
      );
    }

    console.log("2/3 Insertando entidades y escenarios priorizados (FT-177)...");
    for (const entity of SEED_ENTITIES) {
      await pool.query(
        `INSERT INTO entities (id, slug, name, description)
         VALUES ($1, $2, $3, $4)
         ON CONFLICT (slug) DO UPDATE
         SET name = EXCLUDED.name, description = EXCLUDED.description`,
        [entity.id, entity.slug, entity.name, entity.description]
      );
    }

    for (const scenario of SEED_SCENARIOS) {
      await pool.query(
        `INSERT INTO scenarios (
           id, entity_id, title, tramite_context, citizen_persona,
           initial_message, protocol_points_json, source_url
         )
         VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb, $8)
         ON CONFLICT (id) DO NOTHING`,
        [
          scenario.id,
          scenario.entityId,
          scenario.title,
          scenario.tramiteContext,
          scenario.citizenPersona,
          scenario.initialMessage,
          JSON.stringify(scenario.protocolPoints),
          scenario.sourceUrl ?? null,
        ]
      );
    }

    console.log("3/4 Insertando 3 cuentas demo seguras (documento como hash HMAC-SHA256)...");
    for (const demo of DEMO_ACCOUNTS) {
      await pool.query(
        `INSERT INTO users (
           id, document_hash, password_hash, display_name, role, entity_id,
           verified_institution, points, sessions_completed, streak_days, last_practice_at
         )
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, NOW() - INTERVAL '1 day')
         ON CONFLICT (document_hash) DO NOTHING`,
        [
          demo.id,
          hashDocument(demo.document),
          hashPassword(demo.password),
          demo.displayName,
          demo.role,
          demo.entityId,
          demo.verifiedInstitution,
          demo.points,
          demo.sessionsCompleted,
          demo.streakDays,
        ]
      );
    }

    const sessions = buildSeedSessions();
    console.log(
      `4/4 Insertando ${sessions.length} sesiones semilla (4 semanas, Semana 4 liviana)...`
    );

    const nowMs = Date.now();
    for (const s of sessions) {
      const createdAt = new Date(nowMs - s.daysAgo * 86_400_000).toISOString();
      await pool.query(
        `INSERT INTO practice_sessions (
           id, entity_id, scenario_id, server_name, transcript_json,
           score_empathy, score_clarity, score_deescalation, score_resolution,
           flag_defensive_prob, flag_no_route_prob, evaluation_engine,
           feedback_json, created_at
         )
         VALUES ($1, $2, $3, $4, $5::jsonb, $6, $7, $8, $9, $10, $11, $12, $13::jsonb, $14)
         ON CONFLICT (id) DO NOTHING`,
        [
          s.id,
          s.entityId,
          s.scenarioId,
          s.serverName,
          JSON.stringify(s.transcript),
          s.scores.empathy,
          s.scores.clarity,
          s.scores.deescalation,
          s.scores.resolution,
          s.defensiveToneProb,
          s.noClearRouteProb,
          s.evaluationEngine,
          JSON.stringify(s.feedback),
          createdAt,
        ]
      );
    }

    console.log("Seed de ConfIA completado con éxito.");
  } finally {
    await pool.end();
  }
}

main().catch((err) => {
  console.error("Error ejecutando db/seed.ts:", err);
  process.exit(1);
});
