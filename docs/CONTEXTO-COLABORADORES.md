# Contexto Operativo por Colaborador (Agent-Ready)

> **Estado actual en `main`:** El proyecto Next.js 15 ya compila, tiene contratos Zod (`src/lib/schemas.ts`), fórmulas (`src/lib/scoring.ts`), esquema/seed SQL (`db/schema.sql`, `db/seed.ts`), capa modular de **Google Gemini API** (`src/lib/ai/gemini-client.ts` + módulos separados por dueño), los **6 endpoints API respondiendo con mocks válidos**, las **3 vistas base** (`/`, `/entidades`, `/impacto`), CI en GitHub Actions y `tests/smoke-api.mjs`.

---

## Flujo de Desarrollo Obligatorio (Todos)

1. Pide por canal privado el `.env` con `DATABASE_URL` (instancia compartida **Neon / Supabase**), `GEMINI_API_KEY` y `FIRECRAWL_API_KEY`.
2. Crea siempre una rama desde `main` actualizado (**no hagas push directo a `main`**):
   ```bash
   git checkout main && git pull origin main
   git checkout -b feat/<tu-nombre>-<issue>
   ```
3. Edita **únicamente los archivos bajo tu propiedad** (ver cada bloque abajo).
4. Verifica antes de abrir Pull Request:
   ```bash
   pnpm typecheck && pnpm lint && pnpm build
   ```
5. Abre PR hacia `main` (`Closes #<numero>`). GitHub Actions correrá CI y **Joseph (`@joseph12n`)** aprobará el merge.

---

## Setup rápido de Firecrawl (Créditos activos)

Para pruebas de URLs reales o asistencia en `/entidades`:

```bash
npx -y firecrawl-cli@latest setup build --browser
npx skills add firecrawl/skills --skill firecrawl-build
```

---

## 1. Joseph (`@joseph12n`) — *Líder Técnico / IA / Cloud*

- **Issues asignadas:** `#1`, `#2`, `#3`
- **Archivos propios:**
  - `src/app/layout.tsx`, `src/app/globals.css`, `src/components/RoleHeader.tsx`
  - `src/app/page.tsx`, `src/components/interview/InterviewBooth.tsx`, `src/components/interview/EvaluationReport.tsx`
  - `Dockerfile`, `docker-compose.yml`, `README.md`
- **No tocar sin avisar:** `src/app/api/**`, `db/**`, `src/lib/ai/**`.
- **Cómo probar:** `pnpm dev` → abrir `http://localhost:3000` y completar 3–4 turnos + *Finalizar y Evaluar*.

---

## 2. Juan Manuel (`@TheJuanRojasR`) — *TS / APIs / IA*

- **Issues asignadas:** `#4`, `#5`, `#6`, `#7`
- **Archivos propios (aislados para cero conflictos con Juan Felipe):**
  - `src/lib/prompts.ts`, `src/lib/ai/gemini-client.ts`, `src/lib/ai/citizen.ts`, `src/lib/ai/scenario-gen.ts`, `src/lib/ai/firecrawl.ts`
  - `src/app/api/entities/route.ts`, `src/app/api/chat/route.ts`, `src/app/api/scenarios/generate/route.ts`, `src/app/api/scenarios/route.ts`
  - `src/app/entidades/page.tsx`
- **No tocar sin avisar:** `src/lib/ai/evaluator.ts`, `src/app/api/evaluate`, `src/app/api/dashboard`, `src/app/impacto`.
- **Prompt de inicio para copiar en tu agente (Antigravity / Codex / Claude Code):**

```text
Lee AGENTS.md, CONTRIBUTING.md y docs/CONTEXTO-COLABORADORES.md (sección Juan Manuel).
Mis issues asignadas en joseph12n/confIA son #4, #5, #6 y #7.
Solo puedes editar mis archivos propios:
- src/lib/ai/gemini-client.ts, src/lib/ai/citizen.ts, src/lib/ai/scenario-gen.ts, src/lib/ai/firecrawl.ts, src/lib/prompts.ts
- src/app/api/entities/route.ts, src/app/api/chat/route.ts, src/app/api/scenarios/generate/route.ts, src/app/api/scenarios/route.ts
- src/app/entidades/page.tsx
NO edites src/lib/ai/evaluator.ts ni /api/evaluate, /api/dashboard o /impacto.

Arranquemos en rama feat/juan-manuel-gemini-chat con:
1. Revisar y probar con datos reales src/lib/ai/gemini-client.ts y src/lib/ai/citizen.ts (Issue #4 y #5).
2. Conectar GET /api/entities y POST /api/chat contra PostgreSQL compartido (src/lib/db.ts) manteniendo fallback limpio a mocks si falta env.
3. Conectar Firecrawl (onlyMainContent: true, máx 7,000 chars) en firecrawl.ts + scenario-gen.ts + POST /api/scenarios (Issue #6) y pulir /entidades (Issue #7).
Al finalizar cada hito corre pnpm typecheck && pnpm lint && pnpm build y verifica con pnpm test:smoke.
```

---

## 3. Juan Felipe (`@felipe97rg`) — *Data / IA / ML*

- **Issues asignadas:** `#8`, `#9`, `#10`, `#11`
- **Archivos propios (aislados para cero conflictos con Juan Manuel):**
  - `db/schema.sql`, `db/seed.ts`, `src/lib/seed-data.ts`, `src/lib/db.ts`, `src/lib/scoring.ts`
  - `src/lib/ai/evaluator.ts` *(usa `callGeminiJson` de `gemini-client.ts` sin editarlo)*
  - `src/app/api/evaluate/route.ts`, `src/app/api/dashboard/route.ts`
  - `src/app/impacto/page.tsx`, `src/components/impact/WeeklyEvolutionChart.tsx`
- **No tocar sin avisar:** `src/lib/ai/gemini-client.ts`, `citizen.ts`, `scenario-gen.ts`, `src/app/api/chat`, `src/app/api/scenarios/**`, `src/components/interview/*`.
- **Prompt de inicio para copiar en tu agente (Antigravity / Codex / Claude Code):**

```text
Lee AGENTS.md, CONTRIBUTING.md y docs/CONTEXTO-COLABORADORES.md (sección Juan Felipe).
Mis issues asignadas en joseph12n/confIA son #8, #9, #10 y #11.
Solo puedes editar mis archivos propios:
- db/schema.sql, db/seed.ts, src/lib/seed-data.ts, src/lib/db.ts, src/lib/scoring.ts
- src/lib/ai/evaluator.ts
- src/app/api/evaluate/route.ts, src/app/api/dashboard/route.ts
- src/app/impacto/page.tsx, src/components/impact/WeeklyEvolutionChart.tsx
NO edites gemini-client.ts, citizen.ts, scenario-gen.ts, /api/chat ni /api/scenarios/*.

Arranquemos en rama feat/juan-felipe-data-eval con:
1. Validar pnpm db:reset contra la BD compartida Neon/Supabase usando src/lib/db.ts (Issue #8; verificar 3 entidades, 6 escenarios y Semana 4 liviana).
2. Afinar src/lib/ai/evaluator.ts (Issue #9: evaluateWithGemini + generateCoachFeedback) respetando scaleRawScore() y ALERT_THRESHOLD = 0.6 en scoring.ts.
3. Conectar POST /api/evaluate con Promise.allSettled + INSERT INTO practice_sessions (Issue #10) y GET /api/dashboard con SQL real sin caché + /impacto (Issue #11).
Al finalizar corre pnpm typecheck && pnpm lint && pnpm build y verifica con pnpm test:smoke.
```

---

## 4. Kevin (`@KevinSRDev`) — *QA / Pruebas / Video*

- **Issues asignadas:** `#12`, `#13`, `#14`
- **Archivos propios:**
  - `tests/smoke-api.mjs` y documentación/matriz de QA.
- **Prompt de inicio para copiar en tu agente (Antigravity / Codex / Claude Code):**

```text
Lee AGENTS.md, CONTRIBUTING.md y docs/CONTEXTO-COLABORADORES.md (sección Kevin).
Mis issues asignadas en joseph12n/confIA son #12, #13 y #14.
Solo puedes editar tests/smoke-api.mjs y documentación de QA.

Arranquemos en rama feat/kevin-qa con:
1. Validar 2-3 URLs oficiales reales de Bogotá (Secretaría General / Red CADE, Hábitat, Gobierno) usando Firecrawl (Issue #12).
2. Ampliar tests/smoke-api.mjs para verificar flujo E2E (nueva sesión aparece en GET /api/dashboard -> latestPractice y escenario publicado aparece en GET /api/entities) y preparar checklist QA de voz es-CO anti-eco en Chrome HTTPS (Issue #13).
3. Preparar la lista de chequeo previa al video pitch (pnpm db:reset + ensayos cronometrados, Issue #14).
```
