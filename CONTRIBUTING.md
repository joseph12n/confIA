# Guía de Contribución — ConfIA (24h GovTech Hackathon)

Para avanzar en paralelo sin conflictos de merge durante las 24 horas de hackatón, cada integrante tiene propiedad estricta de archivos (incluso dentro de `src/lib/ai/`), una BD compartida en Neon/Supabase y un flujo único de Pull Requests validado por GitHub Actions.

---

## Quick Path (En 5 pasos)

1. **Clona y prepara el entorno:**
   ```bash
   git clone https://github.com/joseph12n/confIA.git && cd confIA
   cp .env.example .env
   pnpm install
   ```
   Pide por canal privado el `DATABASE_URL` compartido (Neon/Supabase) y las llaves `GEMINI_API_KEY` / `FIRECRAWL_API_KEY`. (`db.ts` activa SSL automáticamente cuando `DATABASE_URL` apunta a un host remoto).
2. **Lee tu contexto:** Revisa [`AGENTS.md`](AGENTS.md) y tu bloque (incluyendo el prompt listo para tu agente) en [`docs/CONTEXTO-COLABORADORES.md`](docs/CONTEXTO-COLABORADORES.md).
3. **Crea tu rama desde `main` actualizado (nunca commits directos a `main`):**
   ```bash
   git checkout main && git pull origin main
   git checkout -b feat/<tu-nombre>-<modulo>
   ```
4. **Respeta el contrato Zod (`src/lib/schemas.ts`)** y edita únicamente los archivos de tu propiedad.
5. **Verifica local y abre PR:**
   ```bash
   pnpm typecheck && pnpm lint && pnpm build
   ```
   Abre el PR hacia `main` referenciando tu Issue (`Closes #<num>`). GitHub Actions ejecutará CI y **Joseph (`@joseph12n`)** revisará y aprobará el merge.

---

## Propiedad Estricta de Archivos (Cero Conflictos)

| Integrante | Archivos bajo su propiedad | Qué NO debe editar sin coordinar |
| :--- | :--- | :--- |
| **Joseph (`@joseph12n`)** | `src/app/layout.tsx`, `src/app/globals.css`, `src/components/RoleHeader.tsx`, `src/app/page.tsx`, `src/components/interview/*`, `Dockerfile`, `docker-compose.yml`, `README.md` | `src/app/api/*`, `db/*`, `src/lib/ai/*` |
| **Juan Manuel (`@TheJuanRojasR`)** | `src/lib/prompts.ts`, `src/lib/ai/gemini-client.ts`, `src/lib/ai/citizen.ts`, `src/lib/ai/scenario-gen.ts`, `src/lib/ai/firecrawl.ts`, `src/app/api/entities/route.ts`, `src/app/api/chat/route.ts`, `src/app/api/scenarios/**`, `src/app/entidades/page.tsx` | `src/lib/ai/evaluator.ts`, `src/app/api/evaluate`, `src/app/api/dashboard`, `src/app/impacto` |
| **Juan Felipe (`@felipe97rg`)** | `db/schema.sql`, `db/seed.ts`, `src/lib/seed-data.ts`, `src/lib/db.ts`, `src/lib/scoring.ts`, `src/lib/ai/evaluator.ts`, `src/app/api/evaluate/route.ts`, `src/app/api/dashboard/route.ts`, `src/app/impacto/page.tsx`, `src/components/impact/*` | `src/lib/ai/gemini-client.ts`, `citizen.ts`, `scenario-gen.ts`, `src/app/api/chat`, `src/app/api/scenarios/**`, `src/components/interview/*` |
| **Kevin (`@KevinSRDev`)** | Diseño Figma (`docs/PROMPT-FIGMA.md`), apoyo en Frontend e integración API de vistas (`src/components/**`, `src/app/entidades/page.tsx`, `src/app/impacto/page.tsx`, coordinado), `tests/smoke-api.mjs`, QA y Video | `src/app/api/**`, `db/**`, `src/lib/schemas.ts` sin acuerdo previo |

---

## Reglas Técnicas No Negociables

| Área | Regla |
| :--- | :--- |
| **Contratos API** | Toda entrada y salida de `/api/*` se valida con `src/lib/schemas.ts`. Si cambias un campo, avisa en el grupo antes de hacer push. |
| **Privacidad (Ley 1581)** | Sin datos personales. La identidad es una cookie anónima (`confia_pid`, UUID opaco) que agrupa prácticas para medir hábito; prohibido documento, correo, teléfono y contraseñas; `practice_sessions.server_name` es solo alias demo. |
| **Scoring único** | Usar `scaleRawScore()` (`Math.round((1 + (raw / 4) * 9) * 10) / 10`) y `ALERT_THRESHOLD = 0.6` desde `src/lib/scoring.ts`. |
| **Sin caché en lecturas** | `GET /api/dashboard` y `GET /api/entities` mantienen `export const dynamic = 'force-dynamic'` y fetch con `cache: 'no-store'`. |
| **Timeouts Serverless** | `POST /api/evaluate` y `POST /api/scenarios/generate` mantienen `export const maxDuration = 30`. |
| **Sistema visual** | Paleta Marca Ciudad Bogotá (`#E3272A`, `#225495`, `#F9D248`, `#000000`) con reparto **60‑30‑10**: rojo estructural ≈60 % (header, paneles y marco), neutros ≈30 % (tarjetas y superficies de trabajo), acentos ≈10 % (azul interacción/datos, amarillo destaque). Cards `#FFFFFF` redondeadas con sombra suave, `Open Sans` + `Jost`, iconos `@radix-ui/react-icons` y `tabular-nums` en cifras. Texto largo siempre sobre neutro; sobre rojo, blanco/negro con contraste AA. Cero gradientes neón. Tokens en `src/app/globals.css`; no usar hex sueltos en componentes. |

---

## Checklist de Pull Request

- [ ] Referencia la Issue correspondiente (`Closes #<numero>`).
- [ ] `pnpm typecheck`, `pnpm lint` y `pnpm build` pasan sin errores (y GitHub Actions CI en verde).
- [ ] Si tocaste APIs, `pnpm test:smoke` pasó contra el servidor local.
- [ ] Sin PII real (Ley 1581 de 2012), sin secretos ni ediciones fuera de tu propiedad.
