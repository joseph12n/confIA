-- ConfIA — Esquema PostgreSQL (GovTech Hackathon 2026 — Alcaldía de Bogotá)
-- Cumplimiento Ley 1581 de 2012: cero PII real (sin cédulas, correos ni teléfonos).
-- Compatible con Docker local, Neon, Supabase y Azure Database for PostgreSQL.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. Entidades distritales priorizadas (Informe FT-177) y autónomas
CREATE TABLE IF NOT EXISTS entities (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  description TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Escenarios de micro-práctica (2 minutos) creados por semilla o desde URL/texto
CREATE TABLE IF NOT EXISTS scenarios (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  entity_id UUID NOT NULL REFERENCES entities(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  tramite_context TEXT NOT NULL,
  citizen_persona TEXT NOT NULL,
  initial_message TEXT NOT NULL,
  protocol_points_json JSONB NOT NULL,
  source_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_scenarios_entity_id ON scenarios(entity_id);

-- 3. Sesiones de práctica evaluadas (server_name es únicamente alias demo editable, sin PII)
CREATE TABLE IF NOT EXISTS practice_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  entity_id UUID NOT NULL REFERENCES entities(id) ON DELETE CASCADE,
  scenario_id UUID NOT NULL REFERENCES scenarios(id) ON DELETE CASCADE,
  server_name TEXT NOT NULL,
  transcript_json JSONB NOT NULL,
  score_empathy NUMERIC(3,1) NOT NULL CHECK (score_empathy >= 1.0 AND score_empathy <= 10.0),
  score_clarity NUMERIC(3,1) NOT NULL CHECK (score_clarity >= 1.0 AND score_clarity <= 10.0),
  score_deescalation NUMERIC(3,1) NOT NULL CHECK (score_deescalation >= 1.0 AND score_deescalation <= 10.0),
  score_resolution NUMERIC(3,1) NOT NULL CHECK (score_resolution >= 1.0 AND score_resolution <= 10.0),
  flag_defensive_prob NUMERIC(4,3) NOT NULL CHECK (flag_defensive_prob >= 0.0 AND flag_defensive_prob <= 1.0),
  flag_no_route_prob NUMERIC(4,3) NOT NULL CHECK (flag_no_route_prob >= 0.0 AND flag_no_route_prob <= 1.0),
  evaluation_engine TEXT NOT NULL CHECK (evaluation_engine IN ('gemini', 'mock')),
  feedback_json JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Migración idempotente para bases creadas con versiones anteriores de este esquema
-- (motores 'typesafe' / 'claude_fallback'). NOT VALID: no revalida filas viejas, que
-- `pnpm db:reset` borra; sí aplica a toda inserción nueva.
ALTER TABLE practice_sessions DROP CONSTRAINT IF EXISTS practice_sessions_evaluation_engine_check;
ALTER TABLE practice_sessions ADD CONSTRAINT practice_sessions_evaluation_engine_check
  CHECK (evaluation_engine IN ('gemini', 'mock')) NOT VALID;

-- Identificador anónimo del navegador (cookie `confia_pid`): agrupa prácticas
-- de la misma persona sin almacenar nombre, documento, correo ni teléfono (#34).
ALTER TABLE practice_sessions ADD COLUMN IF NOT EXISTS participant_key TEXT;

CREATE INDEX IF NOT EXISTS idx_practice_sessions_entity_id ON practice_sessions(entity_id);
CREATE INDEX IF NOT EXISTS idx_practice_sessions_created_at ON practice_sessions(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_practice_sessions_entity_created ON practice_sessions(entity_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_practice_sessions_participant_key ON practice_sessions(participant_key);

-- Autenticación (#52): usuarios aprovisionados por script, nunca por auto-registro.
-- El documento se guarda solo como HMAC-SHA256 con AUTH_PEPPER, jamás en claro.
CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  document_hash TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  display_alias TEXT NOT NULL,
  entity_id UUID REFERENCES entities(id),
  role TEXT NOT NULL CHECK (role IN ('server', 'entity_lead', 'admin')),
  must_change_password BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE practice_sessions ADD COLUMN IF NOT EXISTS user_id UUID REFERENCES users(id);

CREATE INDEX IF NOT EXISTS idx_practice_sessions_user_id ON practice_sessions(user_id);

-- ---------------------------------------------------------------------------
-- Seguimiento real 2026 (Power BI del programa Cuidadores de la Confianza)
-- Una fila por asistencia, SEUDONIMIZADA antes de cargarse (Ley 1581 de 2012):
-- sin nombres, documentos, contactos, cargo ni datos sensibles (sexo,
-- orientación, género, edad, etnia, discapacidad). `persona_id` y
-- `facilitador_id` son HMAC-SHA256 con una clave que no vive en el repo ni en
-- la base. La carga la hace un script fuera del repo; `db:reset` no la toca.
-- La lee GET /api/seguimiento (solo agregados, con supresión < 5 personas).
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS seguimiento_2026_asistencias (
  id                  BIGSERIAL PRIMARY KEY,
  persona_id          TEXT NOT NULL,
  fecha               DATE NOT NULL,
  mes                 TEXT NOT NULL,
  trimestre           TEXT,
  entidad             TEXT NOT NULL,
  vinculacion         TEXT,
  servicio_ciudadania TEXT,
  gestor_territorial  TEXT,
  sesion              TEXT NOT NULL,
  tematica            TEXT,
  linea               TEXT,
  modalidad           TEXT,
  facilitador_id      TEXT,
  accesible           TEXT,
  quiz_p1 NUMERIC, quiz_p2 NUMERIC, quiz_p3 NUMERIC, quiz_p4 NUMERIC, quiz_p5 NUMERIC,
  quiz_aciertos NUMERIC, quiz_pct_aciertos NUMERIC,
  sat_objetivos SMALLINT, sat_aplicabilidad SMALLINT, sat_importancia SMALLINT,
  sat_dominio SMALLINT, sat_metodologia SMALLINT, sat_horarios SMALLINT,
  sat_objetivos_2 SMALLINT, sat_motivacion SMALLINT, sat_general SMALLINT,
  cargado_en          TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_seg2026_persona ON seguimiento_2026_asistencias (persona_id);
CREATE INDEX IF NOT EXISTS idx_seg2026_fecha ON seguimiento_2026_asistencias (fecha);
CREATE INDEX IF NOT EXISTS idx_seg2026_entidad ON seguimiento_2026_asistencias (entidad);
