import { query } from "@/lib/db";
import type { DashboardInput, DashboardSessionInput } from "@/lib/dashboard";
import type {
  CoachFeedback,
  CompetencyScores,
  Entity,
  EvaluationEngine,
  Scenario,
  TranscriptTurn,
} from "@/lib/schemas";

/**
 * Acceso a PostgreSQL (SQL directo con `pg`, sin ORM — ver AGENTS.md).
 * Ley 1581 de 2012: aquí no entra ni sale PII; `server_name` es un alias demo.
 *
 * Notas sobre los tipos que devuelve `pg`:
 * - NUMERIC llega como string → se convierte con Number().
 * - TIMESTAMPTZ llega como Date → se serializa con toISOString().
 * - JSONB llega ya parseado.
 */

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isUuid(value: string): boolean {
  return UUID_RE.test(value);
}

function toIso(value: Date | string): string {
  return value instanceof Date ? value.toISOString() : new Date(value).toISOString();
}

// ---------------------------------------------------------------------------
// Contexto de práctica (entidad + escenario)
// ---------------------------------------------------------------------------

interface PracticeContextRow {
  scenario_id: string;
  entity_id: string;
  title: string;
  tramite_context: string;
  citizen_persona: string;
  initial_message: string;
  protocol_points_json: string[];
  source_url: string | null;
  scenario_created_at: Date;
  entity_slug: string;
  entity_name: string;
  entity_description: string;
  entity_created_at: Date;
}

/**
 * Busca un escenario y su entidad. Devuelve null si el id no es un UUID o no existe.
 */
export async function findPracticeContextInDatabase(
  scenarioId: string
): Promise<{ entity: Entity; scenario: Scenario } | null> {
  if (!isUuid(scenarioId)) return null;

  const rows = await query<PracticeContextRow>(
    `SELECT s.id              AS scenario_id,
            s.entity_id,
            s.title,
            s.tramite_context,
            s.citizen_persona,
            s.initial_message,
            s.protocol_points_json,
            s.source_url,
            s.created_at      AS scenario_created_at,
            e.slug            AS entity_slug,
            e.name            AS entity_name,
            e.description     AS entity_description,
            e.created_at      AS entity_created_at
       FROM scenarios s
       JOIN entities e ON e.id = s.entity_id
      WHERE s.id = $1`,
    [scenarioId]
  );

  const row = rows[0];
  if (!row) return null;

  return {
    entity: {
      id: row.entity_id,
      slug: row.entity_slug,
      name: row.entity_name,
      description: row.entity_description,
      createdAt: toIso(row.entity_created_at),
    },
    scenario: {
      id: row.scenario_id,
      entityId: row.entity_id,
      title: row.title,
      tramiteContext: row.tramite_context,
      citizenPersona: row.citizen_persona,
      initialMessage: row.initial_message,
      protocolPoints: row.protocol_points_json,
      sourceUrl: row.source_url,
      createdAt: toIso(row.scenario_created_at),
    },
  };
}

// ---------------------------------------------------------------------------
// Sesiones de práctica
// ---------------------------------------------------------------------------

export interface NewPracticeSession {
  entityId: string;
  scenarioId: string;
  serverName: string;
  transcript: TranscriptTurn[];
  scores: CompetencyScores;
  defensiveToneProb: number;
  noClearRouteProb: number;
  evaluationEngine: EvaluationEngine;
  feedback: CoachFeedback;
  participantKey?: string | null;
}

/**
 * Inserta una sesión evaluada. `id` y `created_at` los asigna PostgreSQL.
 */
export async function insertPracticeSession(
  session: NewPracticeSession
): Promise<{ id: string; createdAt: string }> {
  const rows = await query<{ id: string; created_at: Date }>(
    `INSERT INTO practice_sessions (
       entity_id, scenario_id, server_name, transcript_json,
       score_empathy, score_clarity, score_deescalation, score_resolution,
       flag_defensive_prob, flag_no_route_prob, evaluation_engine, feedback_json,
       participant_key
     )
     VALUES ($1, $2, $3, $4::jsonb, $5, $6, $7, $8, $9, $10, $11, $12::jsonb, $13)
     RETURNING id, created_at`,
    [
      session.entityId,
      session.scenarioId,
      session.serverName,
      JSON.stringify(session.transcript),
      session.scores.empathy,
      session.scores.clarity,
      session.scores.deescalation,
      session.scores.resolution,
      session.defensiveToneProb,
      session.noClearRouteProb,
      session.evaluationEngine,
      JSON.stringify(session.feedback),
      session.participantKey ?? null,
    ]
  );

  const row = rows[0];
  if (!row) throw new Error("PostgreSQL no devolvió la sesión insertada.");
  return { id: row.id, createdAt: toIso(row.created_at) };
}

// ---------------------------------------------------------------------------
// Tablero /impacto
// ---------------------------------------------------------------------------

/** Tope de seguridad: el tablero de la demo maneja decenas o cientos de sesiones. */
const DASHBOARD_SESSION_LIMIT = 5000;

interface DashboardSessionRow {
  id: string;
  entity_id: string;
  scenario_id: string;
  scenario_title: string;
  server_name: string;
  score_empathy: string;
  score_clarity: string;
  score_deescalation: string;
  score_resolution: string;
  flag_defensive_prob: string;
  flag_no_route_prob: string;
  evaluation_engine: EvaluationEngine;
  participant_key: string | null;
  created_at: Date;
}

/**
 * Lee entidades y sesiones para `buildDashboardResponse`. La agregación se hace en
 * TypeScript para compartir exactamente la misma lógica con el modo mock.
 */
export async function loadDashboardInputFromDatabase(now = new Date()): Promise<DashboardInput> {
  const [entityRows, sessionRows] = await Promise.all([
    query<{ id: string; slug: string; name: string }>(
      `SELECT id, slug, name FROM entities ORDER BY created_at, name`
    ),
    query<DashboardSessionRow>(
      `SELECT p.id,
              p.entity_id,
              p.scenario_id,
              s.title AS scenario_title,
              p.server_name,
              p.score_empathy,
              p.score_clarity,
              p.score_deescalation,
              p.score_resolution,
              p.flag_defensive_prob,
              p.flag_no_route_prob,
              p.evaluation_engine,
              p.participant_key,
              p.created_at
         FROM practice_sessions p
         JOIN scenarios s ON s.id = p.scenario_id
        ORDER BY p.created_at DESC
        LIMIT $1`,
      [DASHBOARD_SESSION_LIMIT]
    ),
  ]);

  const scenarioTitles = new Map<string, string>();
  const sessions: DashboardSessionInput[] = sessionRows.map((row) => {
    scenarioTitles.set(row.scenario_id, row.scenario_title);
    return {
      id: row.id,
      entityId: row.entity_id,
      scenarioId: row.scenario_id,
      serverName: row.server_name,
      scores: {
        empathy: Number(row.score_empathy),
        clarity: Number(row.score_clarity),
        deescalation: Number(row.score_deescalation),
        resolution: Number(row.score_resolution),
      },
      defensiveToneProb: Number(row.flag_defensive_prob),
      noClearRouteProb: Number(row.flag_no_route_prob),
      evaluationEngine: row.evaluation_engine,
      participantKey: row.participant_key,
      createdAt: toIso(row.created_at),
    };
  });

  return { source: "database", entities: entityRows, scenarioTitles, sessions, now };
}
