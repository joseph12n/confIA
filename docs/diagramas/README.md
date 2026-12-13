# Diagramas Técnicos de ConfIA (Suite Archify)

Carpeta central con todos los diagramas oficiales de arquitectura, despliegue, modelo relacional SQL y secuencia operativa de **ConfIA** (GovTech Hackathon 2026 — Secretaría General de la Alcaldía Mayor de Bogotá).

Cada diagrama cuenta con su **versión SVG estática** (visible directamente abajo y en GitHub) y su **versión HTML interactiva autónoma** (tema claro/oscuro, zoom/paneo, citas exactas a archivos y líneas del repositorio, vistas guiadas y exportación SVG/PNG/WebM) con navegación cruzada entre diagramas.

## Índice de Diagramas

| # | Diagrama | Tipo | HTML interactivo | SVG estático | Qué documenta |
|---:|---|---|---|---|---|
| 1 | **Arquitectura del Sistema** *(punto de entrada)* | Arquitectura | [`arquitectura-sistema.html`](arquitectura-sistema.html) | [`arquitectura-sistema.svg`](arquitectura-sistema.svg) | Capas completas: usuarios distritales, Middleware RBAC/JWT, vistas Next.js 15, rutas API, Google Gemini, Firecrawl v2, PostgreSQL 16 y fronteras Ley 1581. |
| 2 | **Despliegue e Infraestructura** | Despliegue | [`despliegue-infraestructura.html`](despliegue-infraestructura.html) | [`despliegue-infraestructura.svg`](despliegue-infraestructura.svg) | Pipeline CI/CD (GitHub Actions + SonarCloud), entorno Demo (`Vercel + Neon`) y entorno Soberano Azure (`VM B2s/B4ms` con `Dockerfile` + `docker-compose.yml`). |
| 3 | **Modelo Relacional SQL (PostgreSQL 16)** | ERD / SQL | [`modelo-relacional-sql.html`](modelo-relacional-sql.html) | [`modelo-relacional-sql.svg`](modelo-relacional-sql.svg) | Las 5 tablas físicas de [`db/schema.sql`](../../db/schema.sql) con todas sus columnas, PK/FK/UK, índices y aislamiento de `seguimiento_2026_asistencias`. |
| 4 | **Flujo de Micro-Práctica, Cierre Dinámico y Evaluación** | Secuencia | [`flujo-practica-evaluacion.html`](flujo-practica-evaluacion.html) | [`flujo-practica-evaluacion.svg`](flujo-practica-evaluacion.svg) | Login por rol (`HMAC-SHA256 + scrypt`), bucle de **1 a 10 turnos** con cierre anticipado (`abandoned` / `resolved` / `max_turns`), cámara efímera, evaluación `Promise.allSettled` y tablero `/impacto`. |

---

## Vista Rápida (SVG)

### 1. Arquitectura del Sistema
![Arquitectura del Sistema ConfIA](arquitectura-sistema.svg)
→ Abrir versión interactiva: [`arquitectura-sistema.html`](arquitectura-sistema.html)

### 2. Despliegue e Infraestructura (Vercel/Neon Demo y Azure Soberano)
![Despliegue e Infraestructura ConfIA](despliegue-infraestructura.svg)
→ Abrir versión interactiva: [`despliegue-infraestructura.html`](despliegue-infraestructura.html)

### 3. Modelo Relacional SQL (PostgreSQL 16)
![Modelo Relacional SQL ConfIA](modelo-relacional-sql.svg)
→ Abrir versión interactiva: [`modelo-relacional-sql.html`](modelo-relacional-sql.html)

### 4. Flujo de Micro-Práctica (1–10 Turnos), Cierre Dinámico y Evaluación
![Flujo de Micro-Práctica y Evaluación](flujo-practica-evaluacion.svg)
→ Abrir versión interactiva: [`flujo-practica-evaluacion.html`](flujo-practica-evaluacion.html)

---

## Documentos Relacionados

- **Contexto maestro y necesidades N1–N13:** [`docs/CONTEXTO-MAESTRO.md`](../CONTEXTO-MAESTRO.md)
- **Modelo de costos para el ente jurídico evaluador:** [`docs/MODELO-DE-COSTOS-EVALUADOR.md`](../MODELO-DE-COSTOS-EVALUADOR.md)
- **Esquema SQL fuente:** [`db/schema.sql`](../../db/schema.sql)
- **Contenedor y orquestación:** [`Dockerfile`](../../Dockerfile) · [`docker-compose.yml`](../../docker-compose.yml)
