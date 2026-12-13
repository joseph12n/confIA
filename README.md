# ConfIA — Gimnasio Diario de *Cuidadores de la Confianza*


> **Vigencia (2026-12-12):** no hay `/login` en el MVP. La identidad para métricas es `participant_key` anónimo (#34); las filas de abajo que mencionan `/login`, `HMAC-SHA256` o `scrypt` quedan fuera de alcance y se retoman post-hackathon con SSO institucional.
Micro-práctica conversacional de 2 minutos y evaluación objetiva de atención ciudadana para la **Secretaría General de la Alcaldía Mayor de Bogotá** (GovTech Hackathon 2026 — Track Empleabilidad). Convierte capacitaciones puntuales en hábito diario medible por competencia y entidad, sin exponer datos personales reales (Ley 1581 de 2012).

## Equipo

| Persona | GitHub | Rol |
|---|---|---|
| Joseph | [@joseph12n](https://github.com/joseph12n) | Líder técnico · IA · Cloud · supervisor del flujo |
| Juan Felipe Rodríguez | [@felipe97rg](https://github.com/felipe97rg) | Datos · IA · evaluador · privacidad |
| Juan Manuel Rojas | [@TheJuanRojasR](https://github.com/TheJuanRojasR) | TypeScript · APIs · auth · Firecrawl |
| Kevin | [@KevinSRDev](https://github.com/KevinSRDev) | QA · pruebas · video pitch |

Los commits se atribuyen a la persona autora del PR mediante `.mailmap` y trailers `Co-authored-by`, para que `git shortlog -sne` y la página de contribuidores reflejen el trabajo de cada uno y no solo la cuenta que mergea.

> **Arquitectura interactiva:** Abre [`docs/architecture.html`](docs/architecture.html) en tu navegador (generado con `archify`) para explorar componentes, flujos de IA paralelos y límites de despliegue.

---

## Por qué existe ConfIA (Evidencia Oficial 2025–2026)

| Hallazgo oficial (Seguimiento 2026 y FT-177 2025) | Cómo responde ConfIA |
| :--- | :--- |
| **57 %** de 5.773 servidores asistió a **1 sola sesión** (886 tienen 2 sesiones; activarlas subiría certificaciones **+55 %**). | Cabina de micro-práctica de **2 minutos** (3–4 turnos) en `/` por voz (`es-CO`) o teclado. |
| Cursos asincrónicos pasivos retienen apenas **11 %**. | Simulación activa con ciudadano bogotano dinámico y feedback inmediato *Lo que dijiste vs. Cómo decirlo mejor*. |
| Encuestas en el techo (**97,7 %** en 4–5) y quiz en **4,43 / 5** no discriminan cambio real en ventanilla. | Evaluador independiente del chat con **Google Gemini (`gemini-3.5-flash-lite`)** calibrado (4 competencias `1.0–10.0` + 2 alertas `≥ 0.6`). |
| Brechas fuertes entre entidades (**Red CADE** 96 % protocolos vs. **Alcaldías Locales** 65 % en P2.9 y **Hábitat** IDSC 59,4 %). | Fábrica autónoma `/entidades` (URL con Firecrawl o texto) + tablero `/impacto` sin caché y Semana 4 activa. |

---

## Mapa rápido del sistema (3 roles · 6 APIs · 3 tablas)

| Vista / Ruta | Rol | Función principal | Dueño |
| :--- | :--- | :--- | :--- |
| [`/login`](src/app/login/page.tsx) *(planificado)* | **Todos los roles** | Registro e ingreso por documento (`HMAC-SHA256`) + contraseña (`scrypt`) + código institucional opcional + 3 botones demo | Joseph (`#23`) |
| [`/`](src/app/page.tsx) | **Servidor Público** | Entrevista tú a tú (voz `es-CO` anti-eco + teclado) y Evaluador de Confianza | Joseph (`#1`, `#2`) |
| [`/entidades`](src/app/entidades/page.tsx) | **Líder de Entidad** | Crea y edita escenarios en 30 s desde URL oficial o texto | Juan Manuel (`#7`) |
| [`/impacto`](src/app/impacto/page.tsx) | **Alcaldía de Bogotá** | Banner *Última práctica registrada*, evolución semanal Recharts y brecha prioritaria | Juan Felipe (`#11`) |
| `GET /api/entities` | Backend | Lista entidades priorizadas FT-177 y escenarios (`force-dynamic`) | Juan Manuel (`#5`) |
| `POST /api/chat` | Backend | Turno del ciudadano simulado bogotano (Gemini API) | Juan Manuel (`#5`) |
| `POST /api/evaluate` | Backend | `Promise.allSettled`: Evaluador Gemini + Coach + PostgreSQL (`maxDuration = 30`) | Juan Felipe (`#10`) |
| `POST /api/scenarios/generate` | Backend | Scrape con Firecrawl (máx. 7.000 chars) + borrador Gemini (`maxDuration = 30`) | Juan Manuel (`#6`) |
| `POST /api/scenarios` | Backend | Publica nuevo escenario en PostgreSQL | Juan Manuel (`#6`) |
| `POST /api/auth/*` *(planificado)* | Backend | `login`, `register`, `logout`, `me` con cookie `HttpOnly` firmada y `document_hash` | Joseph (`#23`) |
| `GET /api/dashboard` | Backend | KPIs, serie de 4 semanas, comparativa y brecha (`force-dynamic`) | Juan Felipe (`#11`) |

---

## Quick Start (Local y BD Compartida)

### Opción A — Arranque local en 3 minutos (mocks listos o Neon/Supabase compartido)

```bash
cp .env.example .env
# Pega DATABASE_URL (Neon/Supabase compartido), GEMINI_API_KEY y FIRECRAWL_API_KEY
pnpm install
pnpm dev
```

Abre `http://localhost:3000`. Si dejas las API keys vacías en `.env`, los 6 endpoints funcionan igual con fixtures validados por **Zod** y store en memoria; cuando agregas `DATABASE_URL` (con SSL automático en [`db.ts`](src/lib/db.ts)), `GEMINI_API_KEY` y `FIRECRAWL_API_KEY`, se conectan de forma transparente.

### Opción B — PostgreSQL local opcional con Docker Compose

```bash
cp .env.example .env
docker compose up -d postgres
pnpm db:reset
pnpm dev
```

El compose exige `POSTGRES_PASSWORD` definida en `.env`; sin ella, `docker compose config` falla a propósito.

### Verificación rápida (TypeScript, Lint, Build y Smoke Tests)

```bash
pnpm typecheck
pnpm lint
pnpm build
HOSTNAME=127.0.0.1 PORT=3099 node .next/standalone/server.js &
BASE_URL=http://127.0.0.1:3099 pnpm test:smoke
```

---

## Deploy en Vercel (HTTPS para el micrófono)

1. Importar el repositorio:

```text
Vercel → Add New → Project → joseph12n/confIA
Rama: main
Framework preset: Next.js (se detecta solo)
Build command: pnpm build
```

2. Cargar en **Settings → Environment Variables** (Production, Preview y Development):

| Variable | Valor |
| :--- | :--- |
| `DATABASE_URL` | `postgresql://<user>:<pass>@<host>/<db>?sslmode=require` — host **hosteado** (Neon, Supabase o Azure PostgreSQL); `localhost` no existe para Vercel |
| `GEMINI_API_KEY` | Clave de Google Gemini API |
| `FIRECRAWL_API_KEY` | Clave de Firecrawl |
| `JWT_SECRET` | `openssl rand -hex 32` (32 caracteres o más) |
| `AUTH_PEPPER` | `openssl rand -hex 32` (32 caracteres o más) — el **mismo** valor en local y en Vercel |
| `NEXT_PUBLIC_APP_ENV` | `production` |

3. Bootstrap de la base nueva (en local, contra la `DATABASE_URL` hosteada):

```bash
pnpm install
cp .env.example .env   # completar con los mismos valores de la tabla

cat > db/users.input.json <<'JSON'
[
  {
    "document": "10203040",
    "displayAlias": "Camila Rojas Red CADE",
    "entitySlug": "red-cade",
    "role": "server"
  },
  {
    "document": "99887766",
    "displayAlias": "Lider Habitat",
    "role": "entity_lead"
  }
]
JSON

pnpm db:schema
pnpm db:seed
pnpm users:provision db/users.input.json
```

4. Verificar la demo publicada:

```bash
BASE_URL=https://<tu-deploy>.vercel.app pnpm test:smoke
```

| Dato | Dónde |
| :--- | :--- |
| Contraseñas temporales del paso 3 | `db/users.output.local.json` (ignorado por git) |
| `entitySlug` válidos | `red-cade`, `alcaldias-locales`, `secretaria-habitat` (los crea `pnpm db:seed`) |
| `.env` local | Nunca se sube: Vercel solo lee las variables del panel |

---

## Arquitectura Institucional Alcaldía (Docker · Kubernetes · Azure)

```mermaid
flowchart LR
  U["Servidor / Líder / Alcaldía (HTTPS)"] --> ACA["Azure Container Apps / AKS<br/>(Next.js Standalone · Dockerfile multi-stage)"]
  ACA --> KV["Azure Key Vault<br/>(GEMINI, FIRECRAWL, DATABASE_URL)"]
  ACA --> PG["PostgreSQL Compartido (Neon / Supabase / Azure PG)<br/>(entities · scenarios · practice_sessions)"]
  ACA --> GM["Google Gemini API (gemini-3.5-flash-lite)<br/>Chat + Evaluador Calibrado + Coach + Escenarios"]
  ACA --> FC["Firecrawl Scrape<br/>URLs oficiales (7K chars)"]
```

| Componente | Tecnología en repo | Destino institucional Alcaldía |
| :--- | :--- | :--- |
| **Aplicación Fullstack** | Next.js 15 (App Router, React 19, Node.js, TypeScript) + `output: 'standalone'` | **Azure Container Apps** o **AKS** usando [`Dockerfile`](Dockerfile) |
| **Base de Datos** | PostgreSQL 16 (`pg` SQL puro + SSL auto) en [`db/schema.sql`](db/schema.sql) | **Azure Database for PostgreSQL** (en hackathon: **Neon/Supabase** compartido) |
| **Secretos** | Variables en `.env.example` (cero credenciales en repo) | **Azure Key Vault** inyectado como secretos de contenedor |
| **Privacidad** | Documento protegido con hash `HMAC-SHA256` en Auth; `practice_sessions` e `/impacto` sin documento, correo ni teléfono (`server_name` = alias) | Cumplimiento nativo **Ley 1581 de 2012** |

---

## Variables de Entorno y Firecrawl

| Variable | Uso | Requerida en Hora 0–1 |
| :--- | :--- | :--- |
| `DATABASE_URL` | Cadena PostgreSQL compartida (Neon/Supabase con SSL auto o Docker local) | Para persistencia real |
| `GEMINI_API_KEY` | Ciudadano simulado, Evaluador calibrado, Coach y generador de escenarios | Para IA real |
| `GEMINI_MODEL` | Modelo Gemini (por defecto `gemini-3.5-flash-lite`) | Opcional |
| `GEMINI_MAX_OUTPUT_TOKENS` | Tope de tokens de salida por llamada (por defecto `800`) | Opcional |
| `GEMINI_TOKEN_BUDGET` | Presupuesto de tokens por proceso; al agotarse la app usa el respaldo sin IA (por defecto `50000`) | Opcional |
| `FIRECRAWL_API_KEY` | Ingesta `onlyMainContent: true` de URLs oficiales (créditos activos) | Para `/entidades` por URL |
| `AUTH_PEPPER` | Secreto del hash `HMAC-SHA256` del documento (nunca en claro) | Para `/login` y registro |
| `JWT_SECRET` | Firma `HS256` de la cookie de sesión `HttpOnly` (mínimo 32 caracteres) | Para `/login` y registro |
| `NEXT_PUBLIC_APP_ENV` | Entorno de la app (`development` / `production`) | Opcional |

### Configuración rápida de Firecrawl (créditos activos)

```bash
npx -y firecrawl-cli@latest setup build --browser
npx skills add firecrawl/skills --skill firecrawl-build
```

---

## Documentación, Flujo PR y Contexto del Equipo

- **Flujo Git:** Todo cambio va en rama `feat/<nombre>-<issue>` → PR hacia `main` → GitHub Actions CI ([`.github/workflows/ci.yml`](.github/workflows/ci.yml)) → revisión y merge por **Joseph (`@joseph12n`)**.
- **[`AGENTS.md`](AGENTS.md)** y **[`CLAUDE.md`](CLAUDE.md)** — Reglas técnicas, propiedad de archivos y prohibiciones para agentes (Antigravity, Codex, OpenCode, Claude Code).
- **[`CONTRIBUTING.md`](CONTRIBUTING.md)** — Matriz de propiedad de archivos y checklist de PR.
- **[`docs/CONTEXTO-COLABORADORES.md`](docs/CONTEXTO-COLABORADORES.md)** — Guía por integrante + **prompts de inicio copiables** para sus agentes.
- **[`docs/CONTEXTO-MAESTRO.md`](docs/CONTEXTO-MAESTRO.md)** — Contexto de producto: problema oficial, necesidades **N1–N13**, trazabilidad necesidad → feature → criterio de aceptación, métricas y límites.
- **[`docs/insumos-hackaton-govtech.md`](docs/insumos-hackaton-govtech.md)** — Evidencia oficial completa: consolidado 2026, FT-177 2025, Manual v3, encuestas SEP 2026 y seguimiento Cuidadores 2026.
- **[`docs/PROMPT-FIGMA.md`](docs/PROMPT-FIGMA.md)** — Prompt maestro para Figma AI / Make con el flujo completo de las 4 vistas, tokens y contratos API.
- **[`docs/architecture.html`](docs/architecture.html)** — Diagrama interactivo de arquitectura (`archify`).
- **[`docs/plan-maestro.md`](docs/plan-maestro.md)** — Plan maestro unificado de 24 horas y guion del pitch.
