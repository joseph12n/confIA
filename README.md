# ConfIA — Gimnasio Diario de *Cuidadores de la Confianza*

Micro-práctica conversacional de 2 minutos y evaluación objetiva de atención ciudadana para la **Secretaría General de la Alcaldía Mayor de Bogotá** (GovTech Hackathon 2026 — Track Empleabilidad). Convierte capacitaciones puntuales en hábito diario medible por competencia y entidad, sin exponer datos personales reales (Ley 1581 de 2012).

> **Arquitectura interactiva:** Abre [`docs/architecture.html`](docs/architecture.html) en tu navegador (generado con `archify`) para explorar componentes, flujos de IA paralelos y límites de despliegue.

---

## Por qué existe ConfIA (Evidencia Oficial 2025–2026)

| Hallazgo oficial (Seguimiento 2026 y FT-177 2025) | Cómo responde ConfIA |
| :--- | :--- |
| **57 %** de 5.773 servidores asistió a **1 sola sesión** (886 tienen 2 sesiones; activarlas subiría certificaciones **+55 %**). | Cabina de micro-práctica de **2 minutos** (3–4 turnos) en `/` por voz (`es-CO`) o teclado. |
| Cursos asincrónicos pasivos retienen apenas **11 %**. | Simulación activa con ciudadano bogotano dinámico y feedback inmediato *Lo que dijiste vs. Cómo decirlo mejor*. |
| Encuestas en el techo (**97,7 %** en 4–5) y quiz en **4,43 / 5** no discriminan cambio real en ventanilla. | Evaluador independiente del chat con **Claude Haiku** calibrado (4 competencias `1.0–10.0` + 2 alertas `≥ 0.6`). |
| Brechas fuertes entre entidades (**Red CADE** 96 % protocolos vs. **Alcaldías Locales** 65 % en P2.9 y **Hábitat** IDSC 59,4 %). | Fábrica autónoma `/entidades` (URL con Firecrawl o texto) + tablero `/impacto` sin caché y Semana 4 activa. |

---

## Mapa rápido del sistema (3 roles · 6 APIs · 3 tablas)

| Vista / Ruta | Rol | Función principal | Dueño |
| :--- | :--- | :--- | :--- |
| [`/`](src/app/page.tsx) | **Servidor Público** | Entrevista tú a tú (voz `es-CO` anti-eco + teclado) y Evaluador de Confianza | Joseph |
| [`/entidades`](src/app/entidades/page.tsx) | **Líder de Entidad** | Crea y edita escenarios en 30 s desde URL oficial o texto | Juan Manuel |
| [`/impacto`](src/app/impacto/page.tsx) | **Alcaldía de Bogotá** | Banner *Última práctica registrada*, evolución semanal Recharts y brecha prioritaria | Juan Felipe |
| `GET /api/entities` | Backend | Lista entidades priorizadas FT-177 y escenarios (`force-dynamic`) | Juan Manuel |
| `POST /api/chat` | Backend | Turno del ciudadano simulado bogotano (Claude Haiku) | Juan Manuel |
| `POST /api/evaluate` | Backend | `Promise.allSettled`: Evaluador Claude Haiku + Coach + PG (`maxDuration = 30`) | Juan Felipe |
| `POST /api/scenarios/generate` | Backend | Scrape con Firecrawl (máx. 7.000 chars) + borrador Claude (`maxDuration = 30`) | Juan Manuel |
| `POST /api/scenarios` | Backend | Publica nuevo escenario en PostgreSQL | Juan Manuel |
| `GET /api/dashboard` | Backend | KPIs, serie de 4 semanas, comparativa y brecha (`force-dynamic`) | Juan Felipe |

---

## Quick Start (Local y Docker)

### Opción A — Arranque local en 3 minutos (con mocks Hora 0–1 listos)

```bash
cp .env.example .env
pnpm install
pnpm dev
```

Abre `http://localhost:3000`. En este estado, los 6 endpoints responden con fixtures validados por **Zod** y un store en memoria para probar `/`, `/entidades` e `/impacto` de inmediato.

### Opción B — Con PostgreSQL local vía Docker Compose

```bash
cp .env.example .env
docker compose up -d postgres
pnpm db:reset
pnpm dev
```

### Verificación rápida (TypeScript, Lint, Build y Smoke Tests)

```bash
pnpm typecheck
pnpm lint
pnpm build
PORT=3099 node .next/standalone/server.js &
BASE_URL=http://localhost:3099 pnpm test:smoke
```

---

## Arquitectura Institucional Alcaldía (Docker · Kubernetes · Azure)

```mermaid
flowchart LR
  U["Servidor / Líder / Alcaldía (HTTPS)"] --> ACA["Azure Container Apps / AKS<br/>(Next.js Standalone · Dockerfile multi-stage)"]
  ACA --> KV["Azure Key Vault<br/>(ANTHROPIC, FIRECRAWL)"]
  ACA --> PG["Azure Database for PostgreSQL<br/>(entities · scenarios · practice_sessions)"]
  ACA --> CL["Claude Haiku<br/>Chat + Evaluador + Coach"]
  ACA --> FC["Firecrawl Scrape<br/>URLs oficiales (7K chars)"]
```

| Componente | Tecnología en repo | Destino institucional Alcaldía |
| :--- | :--- | :--- |
| **Aplicación Fullstack** | Next.js 15 (App Router, React 19, Node.js, TypeScript) + `output: 'standalone'` | **Azure Container Apps** o **AKS** usando [`Dockerfile`](Dockerfile) |
| **Base de Datos** | PostgreSQL 16 (`pg` SQL puro) en [`db/schema.sql`](db/schema.sql) | **Azure Database for PostgreSQL** (Flexible Server) |
| **Secretos** | Variables en `.env.example` (cero credenciales en repo) | **Azure Key Vault** inyectado como secretos de contenedor |
| **Privacidad** | Sin cédulas, correos ni teléfonos (`server_name` = alias demo) | Cumplimiento nativo **Ley 1581 de 2012** |

---

## Variables de Entorno

| Variable | Uso | Requerida en Hora 0–1 |
| :--- | :--- | :--- |
| `DATABASE_URL` | Cadena PostgreSQL (Docker, Neon, Supabase o Azure) | Para persistencia real |
| `ANTHROPIC_API_KEY` | Ciudadano simulado, Evaluador calibrado y Coach | Para IA real |
| `CLAUDE_MODEL` | Modelo Anthropic (por defecto `claude-3-5-haiku-latest`) | Opcional |
| `FIRECRAWL_API_KEY` | Ingesta `onlyMainContent: true` de URLs oficiales (créditos activos) | Para `/entidades` por URL |

### Configuración rápida de Firecrawl (créditos activos)

Para pruebas locales, scraping de URLs oficiales y asistencia con la skill de Firecrawl:

```bash
npx -y firecrawl-cli@latest setup build --browser
npx skills add firecrawl/skills --skill firecrawl-build
```

---

## Documentación y Contexto del Equipo

- **[`AGENTS.md`](AGENTS.md)** — Reglas técnicas, tokens visuales y prohibiciones para agentes de IA.
- **[`CONTRIBUTING.md`](CONTRIBUTING.md)** — Flujo de ramas, propiedad estricta de archivos y checklist de PR.
- **[`docs/CONTEXTO-COLABORADORES.md`](docs/CONTEXTO-COLABORADORES.md)** — Guía por integrante (Joseph, Juan Manuel, Juan Felipe, Kevin).
- **[`docs/architecture.html`](docs/architecture.html)** — Diagrama interactivo de arquitectura (`archify`).
- **[`docs/plan-maestro.md`](docs/plan-maestro.md)** — Plan maestro unificado de 24 horas y guion del pitch.
