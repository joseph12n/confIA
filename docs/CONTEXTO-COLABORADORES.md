# Contexto Operativo por Colaborador (Arranque Hora 0–1)

> **Estado actual en `main`:** El proyecto Next.js 15 ya compila, tiene contratos Zod (`src/lib/schemas.ts`), fórmulas (`src/lib/scoring.ts`), esquema/seed SQL (`db/schema.sql`, `db/seed.ts`), los **6 endpoints API respondiendo con mocks válidos**, las **3 vistas base** (`/`, `/entidades`, `/impacto`), `Dockerfile`, `docker-compose.yml` y `tests/smoke-api.mjs`.

---

## 1. Joseph — *Líder Técnico / IA / Cloud*

- **Misión:** Experiencia de entrevista voz/texto en `/`, reporte del Evaluador de Confianza, deploy continuo en Vercel HTTPS, Docker/Compose y polish visual final (`impeccable`).
- **Archivos propios:**
  - `src/app/layout.tsx`, `src/app/globals.css`, `src/components/RoleHeader.tsx`
  - `src/app/page.tsx`, `src/components/interview/InterviewBooth.tsx`, `src/components/interview/EvaluationReport.tsx`
  - `Dockerfile`, `docker-compose.yml`, `README.md`
- **Cómo probar tu módulo:**
  ```bash
  pnpm dev
  # Abrir http://localhost:3000 y probar 3-4 turnos + Finalizar y Evaluar
  ```
- **No tocar sin avisar:** `src/app/api/**`, `db/**`, `src/lib/ai/**`.

---

## 2. Juan Manuel — *TS / APIs / IA*

- **Misión:** Conectar Claude Haiku (`parseJsonSafe` / Tool Use + 1 reintento), el ciudadano simulado bogotano en `POST /api/chat`, la ingesta Firecrawl (máx. 7.000 chars) + generación en `POST /api/scenarios/generate`, persistencia real en `GET /api/entities` y `POST /api/scenarios`, y pulir `/entidades`.
- **Archivos propios:**
  - `src/lib/prompts.ts`, `src/lib/ai/claude.ts`, `src/lib/ai/firecrawl.ts`
  - `src/app/api/entities/route.ts`, `src/app/api/chat/route.ts`, `src/app/api/scenarios/generate/route.ts`, `src/app/api/scenarios/route.ts`
  - `src/app/entidades/page.tsx`
- **Cómo probar tu módulo:**
  ```bash
  curl -s -X POST http://localhost:3000/api/chat -H "Content-Type: application/json" -d '...'
  BASE_URL=http://localhost:3000 pnpm test:smoke
  ```
- **No tocar sin avisar:** `src/app/api/evaluate`, `src/app/api/dashboard`, `src/app/impacto`.

---

## 3. Juan Felipe — *Data / IA / ML*

- **Misión:** Provisionar PostgreSQL (Neon/Supabase o local), validar `pnpm db:reset` con los datos reales del Informe FT-177, conectar **TypeSafe AI (Jev)** con fallback transparente a Claude Haiku (`src/lib/ai/typesafe.ts`), completar `POST /api/evaluate` (`Promise.allSettled` + `INSERT INTO practice_sessions`), conectar `GET /api/dashboard` con SQL real sin caché y afinar `/impacto` (Recharts).
- **Archivos propios:**
  - `db/schema.sql`, `db/seed.ts`, `src/lib/seed-data.ts`, `src/lib/db.ts`, `src/lib/scoring.ts`
  - `src/lib/ai/typesafe.ts`, `src/app/api/evaluate/route.ts`, `src/app/api/dashboard/route.ts`
  - `src/app/impacto/page.tsx`, `src/components/impact/WeeklyEvolutionChart.tsx`
- **Cómo probar tu módulo:**
  ```bash
  docker compose up -d postgres
  pnpm db:reset
  pnpm dev
  # Probar http://localhost:3000/impacto y botón "Actualizar sin caché"
  ```
- **No tocar sin avisar:** `src/app/api/chat`, `src/app/api/scenarios/**`, `src/components/interview/*`.

---

## 4. Kevin — *QA / Pruebas / Video*

- **Misión:** Validar 2–3 URLs reales de entidades de Bogotá + `curl` inicial contra TypeSafe AI desde Hora 1, ampliar `tests/smoke-api.mjs`, certificar micrófono + TTS `es-CO` anti-eco en Chrome sobre Vercel HTTPS, ejecutar pruebas de fallo (fallback TypeSafe → Claude, no-cache) y producir el video pitch final (tras correr `pnpm db:reset`).
- **Archivos propios:**
  - `tests/smoke-api.mjs` y reportes/matriz de QA.
- **Cómo probar:**
  ```bash
  BASE_URL=https://tu-deploy.vercel.app pnpm test:smoke
  ```
