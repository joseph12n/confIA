/**
 * Siembra una cohorte sintética de 250 servidores públicos en PostgreSQL (Ley 1581:
 * documentos ficticios guardados únicamente como hash HMAC-SHA256, cero PII real).
 *
 * Idempotente:
 * - Upsert de los 250 usuarios sintéticos por `document_hash`.
 * - Reemplaza únicamente las sesiones con `participant_key LIKE 'cohort:%'`
 *   sin tocar cuentas demo, sesiones reales ni `seguimiento_2026_asistencias`.
 *
 * Uso: `pnpm db:seed-cohort`
 */
import { config as loadEnv } from "dotenv";
loadEnv({ path: ".env.local" });
loadEnv();

import { getAuthConfig } from "../src/lib/auth/config";
import {
  generateTemporaryPassword,
  hashDocument,
  hashPassword,
} from "../src/lib/auth/password";
import { getPool } from "../src/lib/db";
import type { EvaluationEngine } from "../src/lib/schemas";
import { scaleRawScore } from "../src/lib/scoring";

const ENTITY_SLUGS = [
  { slug: "red-cade", shortLabel: "Red CADE", count: 95 },
  { slug: "alcaldias-locales", shortLabel: "Alcaldías", count: 80 },
  { slug: "secretaria-habitat", shortLabel: "Hábitat", count: 75 },
] as const;

const FIRST_NAMES = [
  "Valentina",
  "Mateo",
  "Sofía",
  "Santiago",
  "Lucía",
  "Sebastián",
  "Mariana",
  "Nicolás",
  "Daniela",
  "Alejandro",
  "Juliana",
  "Tomás",
  "Paula",
  "Gabriel",
  "Natalia",
  "Andrés",
  "Carolina",
  "Felipe",
  "Andrea",
  "Esteban",
  "Camilo",
  "Laura",
  "David",
  "Valeria",
  "Juan",
] as const;

const LAST_NAMES = [
  "Morales",
  "Castillo",
  "Cárdenas",
  "Jiménez",
  "Pardo",
  "Salazar",
  "Rincón",
  "Vargas",
  "Pinzón",
  "Lozano",
  "Gómez",
  "Rodríguez",
  "Martínez",
  "López",
  "González",
  "Pérez",
  "Sánchez",
  "Ramírez",
  "Torres",
  "Rojas",
] as const;

interface CohortUserSpec {
  readonly index: number;
  readonly documentHash: string;
  readonly displayAlias: string;
  readonly entitySlug: string;
  readonly participantKey: string;
  readonly tierBand: "high" | "mid" | "progress" | "start";
}

interface CohortSessionRow {
  readonly entityId: string;
  readonly scenarioId: string;
  readonly serverName: string;
  readonly participantKey: string;
  readonly userId: string;
  readonly empathy: number;
  readonly clarity: number;
  readonly deescalation: number;
  readonly resolution: number;
  readonly defensiveProb: number;
  readonly noRouteProb: number;
  readonly engine: EvaluationEngine;
  readonly createdAtIso: string;
}

/** Generador determinista LCG (sin Math.random) para datos sintéticos reproducibles. */
function nextRand(state: { seed: number }): number {
  state.seed = (state.seed * 1664525 + 1013904223) >>> 0;
  return state.seed / 4294967296;
}

function randRange(state: { seed: number }, min: number, max: number): number {
  return min + nextRand(state) * (max - min);
}

function roundThree(value: number): number {
  return Math.round(value * 1000) / 1000;
}

function resolveTierBand(
  localIndex: number,
  entityTotal: number,
  entitySlug: string
): CohortUserSpec["tierBand"] {
  const ratio = entityTotal > 0 ? localIndex / entityTotal : 0;
  // Variación realista por entidad manteniendo las 4 bandas dentro de cada una.
  if (entitySlug === "red-cade") {
    if (ratio < 0.18) return "high";
    if (ratio < 0.56) return "mid";
    if (ratio < 0.84) return "progress";
    return "start";
  }
  if (entitySlug === "alcaldias-locales") {
    if (ratio < 0.14) return "high";
    if (ratio < 0.48) return "mid";
    if (ratio < 0.80) return "progress";
    return "start";
  }
  if (ratio < 0.12) return "high";
  if (ratio < 0.44) return "mid";
  if (ratio < 0.76) return "progress";
  return "start";
}

function buildUserSpecs(pepper: string): CohortUserSpec[] {
  const specs: CohortUserSpec[] = [];
  const entityAssignments: Array<{
    slug: string;
    shortLabel: string;
    localIndex: number;
    entityTotal: number;
  }> = [];

  for (const item of ENTITY_SLUGS) {
    for (let k = 0; k < item.count; k += 1) {
      entityAssignments.push({
        slug: item.slug,
        shortLabel: item.shortLabel,
        localIndex: k,
        entityTotal: item.count,
      });
    }
  }

  for (let index = 0; index < entityAssignments.length; index += 1) {
    const first = FIRST_NAMES[index % FIRST_NAMES.length];
    const last = LAST_NAMES[Math.floor(index / FIRST_NAMES.length) % LAST_NAMES.length];
    const assignment = entityAssignments[index];
    const syntheticDocument = String(20_000_101 + index);
    const seq = String(index + 1).padStart(3, "0");

    specs.push({
      index,
      documentHash: hashDocument(syntheticDocument, pepper),
      displayAlias: `${first} ${last} · ${assignment.shortLabel}`,
      entitySlug: assignment.slug,
      participantKey: `cohort:u${seq}`,
      tierBand: resolveTierBand(
        assignment.localIndex,
        assignment.entityTotal,
        assignment.slug
      ),
    });
  }

  return specs;
}

function resolveSessionCount(
  band: CohortUserSpec["tierBand"],
  availableScenarios: number,
  rng: { seed: number }
): number {
  const cap = Math.max(1, availableScenarios);
  if (band === "high") return Math.min(cap, 8 + Math.floor(nextRand(rng) * 3));
  if (band === "mid") return Math.min(cap, 4 + Math.floor(nextRand(rng) * 4));
  if (band === "progress") return Math.min(cap, 2 + Math.floor(nextRand(rng) * 2));
  return 1 + Math.floor(nextRand(rng) * 2);
}

function resolveBandMetrics(
  band: CohortUserSpec["tierBand"],
  progressRatio: number,
  rng: { seed: number }
) {
  let rawMin = 1.6;
  let rawMax = 2.9;
  let alertChance = 0.45;
  let geminiChance = 0.55;

  if (band === "high") {
    rawMin = 3.2;
    rawMax = 4.0;
    alertChance = 0;
    geminiChance = 0.8;
  } else if (band === "mid") {
    rawMin = 2.6;
    rawMax = 3.7;
    alertChance = 0.08;
    geminiChance = 0.7;
  } else if (band === "progress") {
    rawMin = 2.1;
    rawMax = 3.3;
    alertChance = 0.2;
    geminiChance = 0.65;
  }

  const bias = progressRatio * 0.25;
  const pickScore = () =>
    scaleRawScore(Math.min(4, randRange(rng, rawMin + bias, rawMax)));

  const hasAlert = nextRand(rng) < alertChance;
  const defensiveProb = hasAlert
    ? roundThree(randRange(rng, 0.62, 0.84))
    : roundThree(randRange(rng, 0.06, 0.34));
  const noRouteProb = hasAlert
    ? roundThree(randRange(rng, 0.64, 0.88))
    : roundThree(randRange(rng, 0.08, 0.38));

  return {
    empathy: pickScore(),
    clarity: pickScore(),
    deescalation: pickScore(),
    resolution: pickScore(),
    defensiveProb,
    noRouteProb,
    engine: (nextRand(rng) < geminiChance ? "gemini" : "mock") as EvaluationEngine,
  };
}

function generateCohortSessions(params: {
  specs: readonly CohortUserSpec[];
  entityIdBySlug: ReadonlyMap<string, string>;
  userIdByDocHash: ReadonlyMap<string, string>;
  scenariosByEntity: ReadonlyMap<string, readonly string[]>;
  nowMs: number;
}): CohortSessionRow[] {
  const rng = { seed: 20_261_213 };
  const rows: CohortSessionRow[] = [];

  for (const user of params.specs) {
    const entityId = params.entityIdBySlug.get(user.entitySlug);
    const userId = params.userIdByDocHash.get(user.documentHash);
    const scenarioIds = entityId ? params.scenariosByEntity.get(entityId) ?? [] : [];
    if (!entityId || !userId || scenarioIds.length === 0) continue;

    const totalSessions = resolveSessionCount(user.tierBand, scenarioIds.length, rng);
    for (let sIdx = 0; sIdx < totalSessions; sIdx += 1) {
      const scenarioId = scenarioIds[sIdx % scenarioIds.length];
      const progressRatio = totalSessions > 1 ? sIdx / (totalSessions - 1) : 1;
      const metrics = resolveBandMetrics(user.tierBand, progressRatio, rng);
      const maxDays = 26;
      const daysAgo = Math.max(
        0.1,
        maxDays * (1 - progressRatio) + randRange(rng, 0, 2.5)
      );
      const createdAtIso = new Date(
        params.nowMs - Math.min(27.5, daysAgo) * 86_400_000
      ).toISOString();

      rows.push({
        entityId,
        scenarioId,
        serverName: user.displayAlias,
        participantKey: user.participantKey,
        userId,
        ...metrics,
        createdAtIso,
      });
    }
  }

  return rows;
}

async function hashPasswordsInChunks(
  count: number,
  rawPassword: string
): Promise<string[]> {
  const hashes: string[] = [];
  const chunkSize = 20;
  for (let i = 0; i < count; i += chunkSize) {
    const end = Math.min(count, i + chunkSize);
    const batch = await Promise.all(
      Array.from({ length: end - i }, () => hashPassword(rawPassword))
    );
    hashes.push(...batch);
  }
  return hashes;
}

async function main(): Promise<void> {
  if (!process.env.DATABASE_URL?.trim()) {
    throw new Error("Falta DATABASE_URL en el entorno.");
  }
  const authConfig = getAuthConfig();
  if (!authConfig) {
    throw new Error("Faltan JWT_SECRET o AUTH_PEPPER válidos (mínimo 32 caracteres).");
  }

  const rawPassword =
    process.env.DEMO_USER_PASSWORD?.trim() || generateTemporaryPassword();

  const pool = getPool();
  try {
    const { rows: entityRows } = await pool.query<{ id: string; slug: string }>(
      "SELECT id, slug FROM entities"
    );
    const entityIdBySlug = new Map(entityRows.map((row) => [row.slug, row.id]));

    const { rows: scenarioRows } = await pool.query<{ id: string; entity_id: string }>(
      "SELECT id, entity_id FROM scenarios ORDER BY created_at ASC, id ASC"
    );
    const scenariosByEntity = new Map<string, string[]>();
    for (const s of scenarioRows) {
      const list = scenariosByEntity.get(s.entity_id) ?? [];
      list.push(s.id);
      scenariosByEntity.set(s.entity_id, list);
    }

    const specs = buildUserSpecs(authConfig.pepper);
    const passwordHashes = await hashPasswordsInChunks(specs.length, rawPassword);

    const { rows: upsertedUsers } = await pool.query<{
      id: string;
      document_hash: string;
    }>(
      `INSERT INTO users (document_hash, password_hash, display_alias, entity_id, role, must_change_password)
       SELECT u.document_hash, u.password_hash, u.display_alias, u.entity_id, 'server', FALSE
         FROM unnest($1::text[], $2::text[], $3::text[], $4::uuid[])
           AS u(document_hash, password_hash, display_alias, entity_id)
       ON CONFLICT (document_hash) DO UPDATE
         SET password_hash = EXCLUDED.password_hash,
             display_alias = EXCLUDED.display_alias,
             entity_id = EXCLUDED.entity_id,
             must_change_password = FALSE,
             updated_at = NOW()
       RETURNING id, document_hash`,
      [
        specs.map((u) => u.documentHash),
        passwordHashes,
        specs.map((u) => u.displayAlias),
        specs.map((u) => entityIdBySlug.get(u.entitySlug) ?? null),
      ]
    );

    const userIdByDocHash = new Map(
      upsertedUsers.map((row) => [row.document_hash, row.id])
    );

    const sessionRows = generateCohortSessions({
      specs,
      entityIdBySlug,
      userIdByDocHash,
      scenariosByEntity,
      nowMs: Date.now(),
    });

    await pool.query(
      "DELETE FROM practice_sessions WHERE participant_key LIKE 'cohort:%'"
    );

    const transcriptPayload = JSON.stringify([
      {
        role: "citizen",
        text: "Buenos días, necesito orientación clara para resolver este trámite hoy.",
      },
      {
        role: "server",
        text: "Con gusto le explico paso a paso los requisitos y le confirmo el módulo exacto.",
      },
    ]);
    const feedbackPayload = JSON.stringify({
      summary: "Práctica de cohorte distrital calibrada por ejes del Manual v3.",
      comparisons: [],
      microHabit: "Confirmar comprensión ciudadana antes de cerrar la atención (P2.9).",
    });

    await pool.query(
      `INSERT INTO practice_sessions (
         entity_id, scenario_id, server_name, transcript_json,
         score_empathy, score_clarity, score_deescalation, score_resolution,
         flag_defensive_prob, flag_no_route_prob, evaluation_engine, feedback_json,
         participant_key, user_id, created_at
       )
       SELECT s.entity_id, s.scenario_id, s.server_name, $1::jsonb,
              s.empathy, s.clarity, s.deescalation, s.resolution,
              s.defensive_prob, s.no_route_prob, s.engine, $2::jsonb,
              s.participant_key, s.user_id, s.created_at
         FROM unnest(
           $3::uuid[], $4::uuid[], $5::text[],
           $6::numeric[], $7::numeric[], $8::numeric[], $9::numeric[],
           $10::numeric[], $11::numeric[], $12::text[],
           $13::text[], $14::uuid[], $15::timestamptz[]
         ) AS s(
           entity_id, scenario_id, server_name,
           empathy, clarity, deescalation, resolution,
           defensive_prob, no_route_prob, engine,
           participant_key, user_id, created_at
         )`,
      [
        transcriptPayload,
        feedbackPayload,
        sessionRows.map((r) => r.entityId),
        sessionRows.map((r) => r.scenarioId),
        sessionRows.map((r) => r.serverName),
        sessionRows.map((r) => r.empathy),
        sessionRows.map((r) => r.clarity),
        sessionRows.map((r) => r.deescalation),
        sessionRows.map((r) => r.resolution),
        sessionRows.map((r) => r.defensiveProb),
        sessionRows.map((r) => r.noRouteProb),
        sessionRows.map((r) => r.engine),
        sessionRows.map((r) => r.participantKey),
        sessionRows.map((r) => r.userId),
        sessionRows.map((r) => r.createdAtIso),
      ]
    );

    const countsByEntity = ENTITY_SLUGS.map(
      (item) => `${item.shortLabel}: ${item.count}`
    ).join(" · ");
    const sampleDocs = Array.from({ length: 5 }, (_, idx) =>
      String(20_000_101 + idx)
    ).join(", ");

    console.log(
      `Cohorte sembrada: ${upsertedUsers.length} usuarios sintéticos (${countsByEntity}) y ${sessionRows.length} sesiones distribuidas en 3 entidades.`
    );
    console.log(
      `Documentos sintéticos de prueba (usan DEMO_USER_PASSWORD en /login): ${sampleDocs} (rango completo 20000101–20000350).`
    );
  } finally {
    await pool.end();
  }
}

main().catch((err: unknown) => {
  console.error(err instanceof Error ? err.message : String(err));
  process.exit(1);
});
