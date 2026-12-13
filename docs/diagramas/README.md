# Diagramas Técnicos de ConfIA (Suite Archify)

Carpeta central con todos los diagramas oficiales de arquitectura, despliegue, modelo relacional SQL y secuencia operativa de **ConfIA** (GovTech Hackathon 2026 — Secretaría General de la Alcaldía Mayor de Bogotá).

Cada diagrama es un archivo HTML autónomo e interactivo (con soporte de **tema claro/oscuro**, zoom/paneo, citas verificadas a archivos y líneas exactas del repositorio, vistas guiadas y exportación directa a **SVG / PNG / WebM** desde su barra superior) y permite **navegar de un diagrama a otro** haciendo clic en los nodos clave.

## Índice de Diagramas

| # | Diagrama | Tipo | Archivo interactivo | Qué documenta |
|---:|---|---|---|---|
| 1 | **Arquitectura del Sistema** *(punto de entrada)* | Arquitectura | [`arquitectura-sistema.html`](arquitectura-sistema.html) | Capas completas de ConfIA: usuarios distritales, Middleware RBAC/JWT, vistas Next.js 15, rutas API (`/api/auth/*`, `/api/chat`, `/api/evaluate`, `/api/scenarios/*`, `/api/dashboard`, `/api/seguimiento`, `/api/uso`), Google Gemini, Firecrawl v2, PostgreSQL 16 y fronteras de privacidad Ley 1581. |
| 2 | **Despliegue e Infraestructura** | Despliegue | [`despliegue-infraestructura.html`](despliegue-infraestructura.html) | Pipeline CI/CD (GitHub Actions + SonarCloud), entorno **Demo Hackathon** (`Vercel + Neon`) y entorno **Soberano Institucional en Azure** (`VM B2s/B4ms` con `Dockerfile` y `docker-compose.yml`, IP estática TLS + `confia-app` + `confia-postgres`). |
| 3 | **Modelo Relacional SQL (PostgreSQL 16)** | ERD / SQL | [`modelo-relacional-sql.html`](modelo-relacional-sql.html) | Las 5 tablas físicas de [`db/schema.sql`](../../db/schema.sql) con todas sus columnas, llaves primarias/foráneas/únicas, índices y aislamiento de `seguimiento_2026_asistencias` frente a `users` (`HMAC-SHA256`), `entities`, `scenarios` y `practice_sessions`. |
| 4 | **Flujo de Micro-Práctica, Cierre Dinámico y Evaluación** | Secuencia | [`flujo-practica-evaluacion.html`](flujo-practica-evaluacion.html) | Ciclo completo extremo a extremo: autenticación por rol (`HMAC-SHA256 + scrypt`), bucle conversacional de **1 a 10 turnos** con cierre anticipado (`abandoned` / `resolved` / `max_turns`), análisis efímero de cámara (Ley 1581), evaluación paralela `Promise.allSettled` y actualización en vivo de `/impacto`. |

## Documentos Relacionados

- **Contexto maestro y necesidades N1–N13:** [`docs/CONTEXTO-MAESTRO.md`](../CONTEXTO-MAESTRO.md)
- **Modelo de costos para el ente jurídico evaluador:** [`docs/MODELO-DE-COSTOS-EVALUADOR.md`](../MODELO-DE-COSTOS-EVALUADOR.md)
- **Esquema SQL fuente:** [`db/schema.sql`](../../db/schema.sql)
- **Contenedor y orquestación:** [`Dockerfile`](../../Dockerfile) · [`docker-compose.yml`](../../docker-compose.yml)

> **Cómo abrirlos localmente:** haz doble clic o abre cualquiera de los archivos `.html` anteriores en tu navegador (funciona offline, sin servidor). Si empiezas por [`arquitectura-sistema.html`](arquitectura-sistema.html), puedes saltar con un clic a Despliegue, Flujo de Secuencia y Modelo Relacional SQL.
