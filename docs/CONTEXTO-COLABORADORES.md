# Contexto Operativo por Colaborador (Agent-Ready)

> **Estado actual en `main`:** El proyecto Next.js 15 ya compila, tiene [`docs/CONTEXTO-MAESTRO.md`](CONTEXTO-MAESTRO.md) (necesidades **N1–N13**), contratos Zod (`src/lib/schemas.ts`), fórmulas (`src/lib/scoring.ts`), esquema/seed SQL (`db/schema.sql`, `db/seed.ts`), capa modular de **Google Gemini API** (`src/lib/ai/gemini-client.ts` + módulos separados por dueño), los **6 endpoints API respondiendo con mocks válidos**, las **3 vistas base** (`/`, `/entidades`, `/impacto`), CI en GitHub Actions y `tests/smoke-api.mjs`.
> **Actualización de arquitectura (Auth Privacy-by-Design):** El MVP incluye registro y login sencillo por documento (validación lógica 6–10 dígitos + hash `HMAC-SHA256`) y contraseña (`scrypt`), con 3 cuentas demo de 1 clic en `/login`, acceso por rol real y botón *Cerrar sesión* en el header (ver Issue `#23`). La tabla analítica y `/impacto` siguen 100 % libres de PII expuesto.

---

## Mapa de propiedad vigente (2026-12-12)

Los bloques por persona de más abajo son el reparto original de la hora 0 y quedaron desfasados respecto de `main`. **Para cualquier archivo que no figure allí, manda esta tabla** (asignación del supervisor):

| Archivo | Dueño |
|---|---|
| `src/lib/participant.ts`, `src/lib/baseline-2026.ts`, `src/lib/dashboard.ts`, `src/lib/repository.ts`, `src/lib/catalog.ts`, `src/lib/mocks.ts`, `src/lib/calibration-set.ts` | Juan Felipe |
| `src/lib/non-verbal.ts`, `src/components/interview/EmotionalPausePanel.tsx`, `src/app/fonts/**` | Joseph |
| `tests/verify-*.ts`, `tests/smoke-api.mjs` *(Kevin lo amplía con la matriz QA)*, `.github/workflows/**`, `.github/CODEOWNERS`, `.github/ISSUE_TEMPLATE/**`, `.github/pull_request_template.md` | Joseph |
| `src/**/*.test.ts` (tests co-locados) | Quien es dueño del módulo que prueban |
| `src/lib/schemas.ts` | **Joseph** (dueño del contrato); todo cambio requiere acuerdo de Juan Felipe y Juan Manuel antes del PR |
| `docs/CONTEXTO-COLABORADORES.md`, `AGENTS.md`, `CLAUDE.md`, `CONTRIBUTING.md` | Supervisor (HACKI), por PR |
| `scripts/calibrar-evaluador.ts` | Juan Felipe |
| `package.json`, `pnpm-lock.yaml`, `pnpm-workspace.yaml` | **Joseph**; todo cambio de dependencia requiere aviso a los cuatro antes del PR |
| `tsconfig.json`, `next.config.ts`, `postcss.config.mjs`, `eslint.config.mjs`, `.env.example`, `.gitignore` | Joseph |
| `Dockerfile`, `docker-compose.yml`, `README.md` | Joseph |
| `src/lib/auth.ts` | **no existe**: fuera del MVP (vigencia #34) |
| `src/app/login/**` | **no existe**: fuera del MVP (vigencia #34) |

Regla: si un PR toca un archivo de esta tabla o de los bloques de abajo sin coordinación previa, se comenta y no se bloquea; si toca `schemas.ts`, `scoring.ts` o `src/app/api/**` sin ser su dueño, se devuelve. Un archivo ausente de todo el mapa se reporta como **sin dueño declarado**, que no es lo mismo que "fuera de propiedad".

**Cierre del mapa:** lo que no figure ni acá ni en los bloques de abajo se asigna así: **raíz y configuración → Joseph**; **`docs/**` → supervisor**, salvo bloque explícito (hoy: `PROMPT-FIGMA.md` → Kevin). **Todo archivo nuevo declara su dueño en el mismo PR que lo crea.** Con esa cláusula el mapa no vuelve a tener huecos: un faltante pasa a ser un incumplimiento del PR, no del mapa.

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

- **Issues asignadas:** `#1`, `#2`, `#3`, `#23` (Auth por documento hash + rol)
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
Lee AGENTS.md, CONTRIBUTING.md, docs/CONTEXTO-MAESTRO.md y docs/CONTEXTO-COLABORADORES.md (sección Juan Manuel).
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
Lee AGENTS.md, CONTRIBUTING.md, docs/CONTEXTO-MAESTRO.md y docs/CONTEXTO-COLABORADORES.md (sección Juan Felipe).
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

## 4. Kevin (`@KevinSRDev`) — *Diseño (Figma) + Frontend + Integración APIs + QA / Video*

- **Issues asignadas:** `#12`, `#13`, `#14`, `#15`
- **Misión ampliada:** Liderar el diseño de interfaz en **Figma** usando [`docs/PROMPT-FIGMA.md`](PROMPT-FIGMA.md), apoyar la implementación frontend e integración con los 6 endpoints API en `/`, `/entidades` e `/impacto` (coordinado con Joseph, Juan Manuel y Juan Felipe), validar URLs reales con Firecrawl, ejecutar la matriz QA y producir el video pitch final.
- **Archivos bajo su alcance:**
  - Frontend e integración API (`#15`, coordinado con el dueño de cada vista para evitar conflictos): `src/components/RoleHeader.tsx`, `src/components/interview/*`, `src/app/entidades/page.tsx`, `src/app/impacto/page.tsx`, `src/components/impact/*`, `src/app/globals.css`.
  - QA y documentación: `tests/smoke-api.mjs`, `docs/PROMPT-FIGMA.md` y matriz de pruebas.
- **Regla de coordinación (cero conflictos):**
  - **No modificar** `src/lib/schemas.ts`, `db/*` ni `src/app/api/**` sin acordar primero con Juan Manuel (`@TheJuanRojasR`) o Juan Felipe (`@felipe97rg`).
  - Trabajar cada entrega en rama propia (`feat/kevin-ui-...` / `feat/kevin-qa-...`) y abrir PR hacia `main`.
- **Prompt de inicio para copiar en tu agente (Antigravity / Codex / Claude Code):**

```text
Lee AGENTS.md, CONTRIBUTING.md, docs/CONTEXTO-MAESTRO.md, docs/PROMPT-FIGMA.md y docs/CONTEXTO-COLABORADORES.md (sección Kevin).
Mis issues asignadas en joseph12n/confIA son #12, #13, #14 y #15.
Mi rol cubre Diseño en Figma -> Frontend React/Tailwind + Integración con los endpoints API + QA/Video:
- Diseño/UI: sigue docs/PROMPT-FIGMA.md (incluyendo Frame 0 /login con registro + 3 botones demo de 1 clic + header autenticado con Cerrar sesión), los tokens GOV.UK + Linear (#F8FAFC, #FFFFFF, borde #E2E8F0, #1E3A8A, #D97706, tabular-nums) y src/lib/schemas.ts.
- NO edites src/app/api/**, db/** ni src/lib/schemas.ts sin coordinar con su dueño.

Arranquemos en rama feat/kevin-frontend-apis con:
1. Usar docs/PROMPT-FIGMA.md para estructurar/validar los 5 frames en Figma (/login, / cabina, / reporte, /entidades, /impacto) y trasladar mejoras visuales e integración limpia a los componentes (Issue #15).
2. Validar 2-3 URLs oficiales reales de Bogotá con Firecrawl (Issue #12).
3. Ampliar tests/smoke-api.mjs para verificar flujo E2E (sesión evaluada -> latestPractice en /api/dashboard; escenario publicado -> /api/entities) y ejecutar checklist QA en Chrome HTTPS (Issue #13).
4. Al finalizar corre pnpm typecheck && pnpm lint && pnpm build y verifica con pnpm test:smoke antes de abrir PR hacia main.
```
