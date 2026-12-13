import type { UserRole } from "@/lib/auth/jwt";
import { query } from "@/lib/db";
import type { DashboardInput, DashboardSessionInput } from "@/lib/dashboard";
import { computeSessionPoints } from "@/lib/roadmap";
import type {
  CoachFeedback,
  CompetencyScores,
  Entity,
  EvaluationEngine,
  RoadmapSummary,
  Scenario,
  ScenarioProgressEntry,
  TranscriptTurn,
} from "@/lib/schemas";
import { MAX_SCORE, PASSING_SCORE } from "@/lib/scoring";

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
  userId?: string | null;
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
       participant_key, user_id
     )
     VALUES ($1, $2, $3, $4::jsonb, $5, $6, $7, $8, $9, $10, $11, $12::jsonb, $13, $14)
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
      session.userId ?? null,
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

export interface AuthUserRecord {
  id: string;
  documentHash: string;
  passwordHash: string;
  displayAlias: string;
  entityId: string | null;
  entityName: string | null;
  role: UserRole;
  mustChangePassword: boolean;
}

export interface ProvisionedUserInput {
  documentHash: string;
  passwordHash: string;
  displayAlias: string;
  entityId: string | null;
  role: UserRole;
}

interface AuthUserRow {
  id: string;
  document_hash: string;
  password_hash: string;
  display_alias: string;
  entity_id: string | null;
  entity_name: string | null;
  role: UserRole;
  must_change_password: boolean;
}

function toAuthUser(row: AuthUserRow): AuthUserRecord {
  return {
    id: row.id,
    documentHash: row.document_hash,
    passwordHash: row.password_hash,
    displayAlias: row.display_alias,
    entityId: row.entity_id,
    entityName: row.entity_name,
    role: row.role,
    mustChangePassword: row.must_change_password,
  };
}

export async function findUserByDocumentHash(
  documentHash: string
): Promise<AuthUserRecord | null> {
  const rows = await query<AuthUserRow>(
    `SELECT u.id, u.document_hash, u.password_hash, u.display_alias, u.entity_id,
            e.name AS entity_name, u.role, u.must_change_password
       FROM users u
       LEFT JOIN entities e ON e.id = u.entity_id
      WHERE u.document_hash = $1
      LIMIT 1`,
    [documentHash]
  );
  const row = rows[0];
  return row ? toAuthUser(row) : null;
}

export async function findUserById(id: string): Promise<AuthUserRecord | null> {
  if (!isUuid(id)) return null;

  const rows = await query<AuthUserRow>(
    `SELECT u.id, u.document_hash, u.password_hash, u.display_alias, u.entity_id,
            e.name AS entity_name, u.role, u.must_change_password
       FROM users u
       LEFT JOIN entities e ON e.id = u.entity_id
      WHERE u.id = $1
      LIMIT 1`,
    [id]
  );
  const row = rows[0];
  return row ? toAuthUser(row) : null;
}

export async function updateUserPassword(
  id: string,
  passwordHash: string
): Promise<void> {
  await query(
    `UPDATE users
        SET password_hash = $2, must_change_password = FALSE, updated_at = NOW()
      WHERE id = $1`,
    [id, passwordHash]
  );
}

export async function insertProvisionedUsers(
  users: ProvisionedUserInput[]
): Promise<string[]> {
  if (users.length === 0) {
    return [];
  }

  const rows = await query<{ document_hash: string }>(
    `INSERT INTO users (document_hash, password_hash, display_alias, entity_id, role, must_change_password)
     SELECT u.document_hash, u.password_hash, u.display_alias, u.entity_id, u.role, TRUE
       FROM unnest($1::text[], $2::text[], $3::text[], $4::uuid[], $5::text[])
         AS u(document_hash, password_hash, display_alias, entity_id, role)
     ON CONFLICT (document_hash) DO NOTHING
     RETURNING document_hash`,
    [
      users.map((user) => user.documentHash),
      users.map((user) => user.passwordHash),
      users.map((user) => user.displayAlias),
      users.map((user) => user.entityId),
      users.map((user) => user.role),
    ]
  );

  return rows.map((row) => row.document_hash);
}

export interface UserProgressRecord {
  sessions: number;
  averageScore: number;
  streakDays: number;
  points: number;
}

/**
 * Zona horaria del programa. La racha cuenta días calendario de Bogotá (UTC−5):
 * en UTC, una práctica después de las 7 p. m. caía en el día siguiente.
 */
export const PROGRAM_TIME_ZONE = "America/Bogota";

/** Fecha calendario ("YYYY-MM-DD") de un instante en la zona indicada. */
export function calendarDay(instant: Date, timeZone: string = PROGRAM_TIME_ZONE): string {
  // en-CA da el formato ISO YYYY-MM-DD.
  return new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(instant);
}

/**
 * Días seguidos con práctica, terminando hoy o ayer (si hoy aún no practicó, la
 * racha sigue viva). `days` son fechas "YYYY-MM-DD" en `PROGRAM_TIME_ZONE`, sin
 * repetir y de la más reciente a la más antigua.
 */
export function computeStreakDays(
  days: string[],
  now: Date,
  timeZone: string = PROGRAM_TIME_ZONE
): number {
  if (days.length === 0) return 0;

  const dayMs = 86_400_000;
  // Aritmética de fechas calendario: ambas se anclan a medianoche UTC del mismo día.
  const today = Date.parse(`${calendarDay(now, timeZone)}T00:00:00Z`);
  const lastDay = Date.parse(`${days[0]}T00:00:00Z`);

  if (Math.round((today - lastDay) / dayMs) > 1) return 0;

  let streak = 1;
  for (let index = 1; index < days.length; index += 1) {
    const previous = Date.parse(`${days[index - 1]}T00:00:00Z`);
    const current = Date.parse(`${days[index]}T00:00:00Z`);
    if (Math.round((previous - current) / dayMs) !== 1) break;
    streak += 1;
  }

  return streak;
}

interface UserProgressRow {
  sessions: number;
  average_score: string;
  points: number;
}

interface UserDayRow {
  day: string;
}

export async function loadUserProgress(
  userId: string,
  now = new Date()
): Promise<UserProgressRecord> {
  const [totals] = await query<UserProgressRow>(
    `SELECT COUNT(*)::int AS sessions,
            COALESCE(ROUND(AVG((score_empathy + score_clarity + score_deescalation + score_resolution) / 4)::numeric, 1), 0)::text AS average_score,
            COALESCE(SUM(CASE
              WHEN ((score_empathy + score_clarity + score_deescalation + score_resolution) / 4) >= 9.0 THEN 35
              WHEN ((score_empathy + score_clarity + score_deescalation + score_resolution) / 4) >= 8.0 THEN 25
              ELSE 10
            END), 0)::int AS points
       FROM practice_sessions
      WHERE user_id = $1`,
    [userId]
  );

  const dayRows = await query<UserDayRow>(
    `SELECT DISTINCT to_char(created_at AT TIME ZONE $2, 'YYYY-MM-DD') AS day
       FROM practice_sessions
      WHERE user_id = $1
      ORDER BY day DESC
      LIMIT 90`,
    [userId, PROGRAM_TIME_ZONE]
  );

  return {
    sessions: totals?.sessions ?? 0,
    averageScore: Number(totals?.average_score ?? 0),
    streakDays: computeStreakDays(dayRows.map((row) => row.day), now),
    points: totals?.points ?? 0,
  };
}

interface RoadmapSessionRow {
  scenario_id: string;
  overall_score: string;
}

export function aggregateRoadmapFromRows(
  rows: ReadonlyArray<{ scenarioId: string; overallScore: number }>
): RoadmapSummary {
  const byScenario = new Map<string, ScenarioProgressEntry>();
  let totalPoints = 0;

  for (const row of rows) {
    const score = Math.round(row.overallScore * 10) / 10;
    totalPoints += computeSessionPoints(score);
    const prev = byScenario.get(row.scenarioId);
    if (!prev) {
      byScenario.set(row.scenarioId, {
        scenarioId: row.scenarioId,
        bestScore: score,
        lastScore: score,
        attempts: 1,
        passed: score >= PASSING_SCORE,
      });
    } else {
      byScenario.set(row.scenarioId, {
        scenarioId: row.scenarioId,
        bestScore: Math.max(prev.bestScore, score),
        lastScore: prev.lastScore,
        attempts: prev.attempts + 1,
        passed: prev.passed || score >= PASSING_SCORE,
      });
    }
  }

  const entries = Array.from(byScenario.values());
  const passedCount = entries.filter((entry) => entry.passed).length;

  return {
    entries,
    totalPoints,
    totalSessions: rows.length,
    passedCount,
    passingScore: PASSING_SCORE,
    maxScore: MAX_SCORE,
  };
}

export async function loadRoadmapProgressFromDatabase(params: {
  userId: string | null;
  participantKey: string | null;
}): Promise<RoadmapSummary> {
  if (!params.userId && !params.participantKey) {
    return aggregateRoadmapFromRows([]);
  }

  const whereClause = params.userId
    ? "user_id = $1"
    : "participant_key = $1 AND user_id IS NULL AND participant_key NOT LIKE 'seed:%'";
  const paramValue = params.userId ?? params.participantKey;

  const rows = await query<RoadmapSessionRow>(
    `SELECT scenario_id,
            ROUND(((score_empathy + score_clarity + score_deescalation + score_resolution) / 4)::numeric, 1)::text AS overall_score
       FROM practice_sessions
      WHERE ${whereClause}
      ORDER BY created_at DESC`,
    [paramValue]
  );

  return aggregateRoadmapFromRows(
    rows.map((row) => ({
      scenarioId: row.scenario_id,
      overallScore: Number(row.overall_score),
    }))
  );
}
