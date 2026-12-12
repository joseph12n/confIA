# Contexto Operativo por Colaborador (Arranque Hora 0–1)

> **Estado actual en `main`:** El proyecto Next.js 15 ya compila, tiene contratos Zod (`src/lib/schemas.ts`), fórmulas (`src/lib/scoring.ts`), esquema/seed SQL (`db/schema.sql`, `db/seed.ts`), los **6 endpoints API respondiendo con mocks válidos**, las **3 vistas base** (`/`, `/entidades`, `/impacto`), `Dockerfile`, `docker-compose.yml` y `tests/smoke-api.mjs`.
> **Decisión técnica actualizada:** Por disponibilidad de créditos y velocidad en las 24h, retiramos TypeSafe AI y consolidamos el **Evaluador Calibrado** en **Claude Haiku** (`Promise.allSettled` paralelo al Coach), priorizando **Firecrawl** (créditos activos) para la ingesta real de URLs oficiales.

---

## Setup rápido de Firecrawl (Créditos activos)

Si trabajas en `/entidades` o en validación de URLs oficiales de Bogotá:

```bash
npx -y firecrawl-cli@latest setup build --browser
npx skills add firecrawl/skills --skill firecrawl-build
```

---

## 1. Joseph (`@joseph12n`) — *Líder Técnico / IA / Cloud*

- **Issues asignadas:** `#1`, `#2`, `#3`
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

## 2. Juan Manuel (`@TheJuanRojasR`) — *TS / APIs / IA*

- **Issues asignadas:** `#4`, `#5`, `#6`, `#7`
- **Misión:** Conectar Claude Haiku (`parseJsonSafe` / Tool Use + 1 reintento), el ciudadano simulado bogotano en `POST /api/chat`, la ingesta activa con **Firecrawl** (API v1 `onlyMainContent: true`, máx. 7.000 chars) + generación en `POST /api/scenarios/generate`, persistencia real en `GET /api/entities` y `POST /api/scenarios`, y pulir `/entidades`.
- **Archivos propios:**
  - `src/lib/prompts.ts`, `src/lib/ai/claude.ts`, `src/lib/ai/firecrawl.ts`
  - `src/app/api/entities/route.ts`, `src/app/api/chat/route.ts`, `src/app/api/scenarios/generate/route.ts`, `src/app/api/scenarios/route.ts`
  - `src/app/entidades/page.tsx`
- **Cómo probar tu módulo:**
  ```bash
  BASE_URL=http://localhost:3000 pnpm test:smoke
  ```
- **No tocar sin avisar:** `src/app/api/evaluate`, `src/app/api/dashboard`, `src/app/impacto`.

---

## 3. Juan Felipe (`@felipe97rg`) — *Data / IA / ML*

- **Issues asignadas:** `#8`, `#9`, `#10`, `#11`
- **Misión:** Provisionar PostgreSQL (Neon/Supabase o local), validar `pnpm db:reset` con los datos reales del Informe FT-177, implementar el **Evaluador Calibrado con Claude Haiku** (4 competencias `0..4` escaladas con `scoring.ts` + 2 alertas `>= 0.6`), completar `POST /api/evaluate` (`Promise.allSettled` + `INSERT INTO practice_sessions`), conectar `GET /api/dashboard` con SQL real sin caché y afinar `/impacto` (Recharts).
- **Archivos propios:**
  - `db/schema.sql`, `db/seed.ts`, `src/lib/seed-data.ts`, `src/lib/db.ts`, `src/lib/scoring.ts`
  - `src/app/api/evaluate/route.ts`, `src/app/api/dashboard/route.ts`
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

## 4. Kevin (`@KevinSRDev`) — *QA / Pruebas / Video*

- **Issues asignadas:** `#12`, `#13`, `#14`
- **Misión:** Validar 2–3 URLs reales de entidades de Bogotá con **Firecrawl** desde Hora 1, ampliar `tests/smoke-api.mjs`, certificar micrófono + TTS `es-CO` anti-eco en Chrome sobre Vercel HTTPS, ejecutar pruebas de fallo (resiliencia `Promise.allSettled` con Coach degradado, respaldo modo texto en `/entidades`, no-cache) y producir el video pitch final (tras correr `pnpm db:reset`).
- **Archivos propios:**
  - `tests/smoke-api.mjs` y reportes/matriz de QA.
- **Cómo probar:**
  ```bash
  BASE_URL=https://tu-deploy.vercel.app pnpm test:smoke
  ```
