# Guía de Contribución — ConfIA (24h GovTech Hackathon)

Para avanzar en paralelo sin conflictos de merge durante las 24 horas de hackatón, cada integrante tiene propiedad clara de archivos, contratos compartidos en Zod y criterios de verificación antes de cada PR.

---

## Quick Path (En 5 pasos)

1. **Clona y prepara el entorno:**
   ```bash
   git clone https://github.com/joseph12n/confIA.git && cd confIA
   cp .env.example .env
   pnpm install
   ```
2. **Lee tu contexto:** Revisa [`AGENTS.md`](AGENTS.md) y tu bloque en [`docs/CONTEXTO-COLABORADORES.md`](docs/CONTEXTO-COLABORADORES.md).
3. **Crea tu rama desde `main` actualizado:**
   ```bash
   git checkout main && git pull origin main
   git checkout -b feat/<tu-nombre>-<modulo>
   ```
4. **Respeta el contrato Zod (`src/lib/schemas.ts`)** y modifica únicamente los archivos de tu propiedad.
5. **Verifica antes de abrir PR:**
   ```bash
   pnpm typecheck && pnpm lint && pnpm build
   ```

---

## Propiedad Estricta de Archivos (Cero Conflictos)

| Integrante | Archivos bajo su propiedad | Qué NO debe editar sin coordinar |
| :--- | :--- | :--- |
| **Joseph** *(Líder Técnico / IA / Cloud)* | `src/app/layout.tsx`, `src/app/globals.css`, `src/components/RoleHeader.tsx`, `src/app/page.tsx`, `src/components/interview/*`, `Dockerfile`, `docker-compose.yml`, `README.md` | Rutas `/api/*`, `db/*`, `src/lib/ai/*` |
| **Juan Manuel** *(TS / APIs / IA)* | `src/lib/schemas.ts` *(coordinado)*, `src/lib/prompts.ts`, `src/lib/ai/claude.ts`, `src/lib/ai/firecrawl.ts`, `src/app/api/entities/route.ts`, `src/app/api/chat/route.ts`, `src/app/api/scenarios/**`, `src/app/entidades/page.tsx` | `src/app/api/evaluate`, `src/app/api/dashboard`, `src/app/impacto` |
| **Juan Felipe** *(Data / IA / ML)* | `db/schema.sql`, `db/seed.ts`, `src/lib/db.ts`, `src/lib/scoring.ts`, `src/lib/seed-data.ts`, `src/lib/ai/typesafe.ts`, `src/app/api/evaluate/route.ts`, `src/app/api/dashboard/route.ts`, `src/app/impacto/page.tsx`, `src/components/impact/*` | `src/app/api/chat`, `src/app/api/scenarios/**`, `src/components/interview/*` |
| **Kevin** *(QA / Pruebas / Video)* | `tests/smoke-api.mjs`, documentación de pruebas y validaciones de URLs | Lógica de producción sin issue asignada |

---

## Reglas Técnicas No Negociables

| Área | Regla |
| :--- | :--- |
| **Contratos API** | Toda entrada y salida de `/api/*` se valida con `src/lib/schemas.ts`. Si cambias un campo, avisa en el grupo antes de hacer push. |
| **Privacidad (Ley 1581)** | Prohibido pedir o almacenar cédulas, correos, teléfonos o nombres reales de ciudadanos/servidores. `server_name` es solo alias demo. |
| **Scoring único** | Usar `scaleRawScore()` (`Math.round((1 + (raw / 4) * 9) * 10) / 10`) y `ALERT_THRESHOLD = 0.6` desde `src/lib/scoring.ts`. |
| **Sin caché en lecturas** | `GET /api/dashboard` y `GET /api/entities` mantienen `export const dynamic = 'force-dynamic'` y fetch con `cache: 'no-store'`. |
| **Timeouts Serverless** | `POST /api/evaluate` y `POST /api/scenarios/generate` mantienen `export const maxDuration = 30`. |
| **Estética Cívica** | Fondo `#F8FAFC`, cards `#FFFFFF` con borde `1px solid #E2E8F0`, acento `#1E3A8A`, `tabular-nums` en cifras. Cero gradientes neón ni cards anidadas. |

---

## Checklist de Pull Request

- [ ] Referencia la Issue correspondiente (`Closes #<numero>`).
- [ ] `pnpm typecheck` y `pnpm lint` pasan sin errores.
- [ ] `pnpm build` compila limpio.
- [ ] Si tocaste APIs, `pnpm test:smoke` pasó contra el servidor local.
- [ ] No hay secretos (`.env`, API keys) ni archivos fuera de tu propiedad sin acuerdo previo.
