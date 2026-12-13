import "dotenv/config";
import fs from "node:fs";
import path from "node:path";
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
      // Sin CASCADE y sin vaciar `entities`: `users.entity_id` (#52) apunta a
      // `entities`, y un TRUNCATE ... CASCADE borraba también a todos los usuarios
      // aprovisionados. Las entidades semilla se recuperan con el upsert por slug.
      await pool.query("TRUNCATE TABLE practice_sessions, scenarios RESTART IDENTITY;");

      // Las entidades creadas desde /entidades sí se borran, salvo las que tengan
      // usuarios asignados (si la tabla `users` ya existe en esta base).
      const { rows } = await pool.query<{ has_users: boolean }>(
        "SELECT to_regclass('public.users') IS NOT NULL AS has_users"
      );
      const keepWithUsers = rows[0]?.has_users
        ? " AND NOT EXISTS (SELECT 1 FROM users u WHERE u.entity_id = entities.id)"
        : "";
      await pool.query(`DELETE FROM entities WHERE slug <> ALL($1::text[])${keepWithUsers}`, [
        SEED_ENTITIES.map((e) => e.slug),
      ]);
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

    const sessions = buildSeedSessions();
    console.log(
      `3/3 Insertando ${sessions.length} sesiones semilla (4 semanas, Semana 4 liviana)...`
    );

    const nowMs = Date.now();
    for (const s of sessions) {
      const createdAt = new Date(nowMs - s.daysAgo * 86_400_000).toISOString();
      await pool.query(
        `INSERT INTO practice_sessions (
           id, entity_id, scenario_id, server_name, transcript_json,
           score_empathy, score_clarity, score_deescalation, score_resolution,
           flag_defensive_prob, flag_no_route_prob, evaluation_engine,
           feedback_json, created_at, participant_key
         )
         VALUES ($1, $2, $3, $4, $5::jsonb, $6, $7, $8, $9, $10, $11, $12, $13::jsonb, $14, $15)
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
          s.participantKey,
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
