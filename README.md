<div align="center">

# ConfIA — Gimnasio Diario de Cuidadores de la Confianza

**Micro-entrenador conversacional con IA para el servicio a la ciudadanía de la Alcaldía Mayor de Bogotá (GovTech Hackathon 2026)**

[![Live Demo](https://img.shields.io/badge/Demo_en_Vivo-confia--govtech.vercel.app-E3272A?style=for-the-badge&logo=vercel&logoColor=white)](https://confia-govtech.vercel.app/)
[![CI ConfIA](https://img.shields.io/github/actions/workflow/status/joseph12n/confIA/ci.yml?branch=main&label=CI%20%28Typecheck%2C%20Lint%2C%20Tests%20%26%20Build%29&style=for-the-badge&logo=githubactions&logoColor=white)](https://github.com/joseph12n/confIA/actions/workflows/ci.yml)
[![Quality Gate Status](https://img.shields.io/sonar/quality_gate/joseph12n_confIA?server=https%3A%2F%2Fsonarcloud.io&style=for-the-badge&logo=sonarcloud&logoColor=white)](https://sonarcloud.io/summary/new_code?id=joseph12n_confIA)

[![Next.js 15](https://img.shields.io/badge/Next.js-15-000000?style=flat-square&logo=nextdotjs&logoColor=white)](https://nextjs.org/)
[![React 19](https://img.shields.io/badge/React-19-225495?style=flat-square&logo=react&logoColor=white)](https://react.dev/)
[![TypeScript Strict](https://img.shields.io/badge/TypeScript-Strict-3178C6?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![PostgreSQL 16](https://img.shields.io/badge/PostgreSQL-16-4169E1?style=flat-square&logo=postgresql&logoColor=white)](https://www.postgresql.org/)
[![Google Gemini](https://img.shields.io/badge/Google_Gemini-Flash_Lite-8E75B2?style=flat-square&logo=googlegemini&logoColor=white)](https://ai.google.dev/)
[![Firecrawl](https://img.shields.io/badge/Firecrawl-Protocol_Ingestion-FF6B35?style=flat-square)](https://firecrawl.dev/)
[![Docker](https://img.shields.io/badge/Docker-Standalone-2496ED?style=flat-square&logo=docker&logoColor=white)](Dockerfile)
[![Ley 1581](https://img.shields.io/badge/Ley_1581_de_2012-Privacy_by_Design-1F7A4D?style=flat-square)](#-privacidad-ley-1581-e-invariantes-técnicas)

[Demo en Vivo](https://confia-govtech.vercel.app/) · [Evidencia Oficial](#-el-problema-y-la-evidencia-oficial) · [Capacidades](#-capacidades-del-producto-4-vistas--3-roles) · [Diagramas](#️-arquitectura-y-diagramas-archify) · [API y Esquema SQL](#-mapa-de-api-y-base-de-datos) · [Costos](#-sostenibilidad-y-modelo-de-costos) · [Quick Start](#-quick-start-local-y-despliegue)

</div>

---

**ConfIA** transforma la capacitación teórica y los protocolos del **Manual de Servicio a la Ciudadanía v3 (Directiva 010 de 2025)** en **micro-prácticas conversacionales de 1 a 10 turnos** por voz o teclado frente a un ciudadano bogotano simulado con IA, calibradas automáticamente con retroalimentación accionable sobre las **4 competencias oficiales** y **2 alertas tempranas de riesgo**.

> **Resultado clave en sostenibilidad y tokens:** el cierre inteligente dinámico (abandono desde el turno 1 ante maltrato o cierre resuelto desde el turno 2 al confirmar P2.9) reduce el promedio real a **~4,7 turnos** frente a 10 turnos fijos (**51 % de ahorro**), con un costo promedio de IA de **USD 0,0263 (`COP 93`) por sesión** (o **`COP 17`** usando Web Speech sin análisis visual).

---

## 📊 El Problema y la Evidencia Oficial

El punto de partida no es genérico: está anclado en el diagnóstico oficial de la **Secretaría General de la Alcaldía Mayor de Bogotá (2025–2026)** recopilado en [`docs/CONTEXTO-MAESTRO.md`](docs/CONTEXTO-MAESTRO.md) y [`docs/insumos-hackaton-govtech.md`](docs/insumos-hackaton-govtech.md).

| Hallazgo oficial (2025–2026) | Dato medido | Cómo responde ConfIA |
| --- | --- | --- |
| **Baja reiteración en taller** | **5.773** capacitados en **116** jornadas (**18.289** asistencias), pero **57 %** solo asiste a 1 sesión | Micro-cabina diaria de 3–5 min en navegador con roadmap de 10 niveles y racha personal |
| **El refuerzo funciona** | **886** servidores con 2 sesiones lograron **+55 %** en certificación; quiz promedio **4,43/5** y **97,7 %** satisfacción | Práctica repetible por nivel hasta superar **8,0/10** antes de desbloquear el siguiente caso |
| **Baja retención asincrónica** | Solo **11 %** de retención en capacitación asincrónica pasiva | Simulación activa con voz (`es-CO`), tensión adaptable y *Finalizar y Evaluar* inmediato |
| **Brecha en atención virtual (SEP 2026)** | **69,5 %** de resolución y **69,4 %** de lenguaje claro en canal virtual | Escenarios diferenciados por canal (presencial y virtual) con foco en lenguaje claro |
| **Brecha en cierre FT-177 (P2.9)** | Verificación de entendimiento cae a **65–72 %** (Alcaldías Locales: **65 %**; Red CADE: **96 %**) | Alerta binaria `sin_cierre_p29` (`>= 0,6`) y cierre temprano solo cuando se confirma P2.9 |
| **Priorización territorial** | Brecha crítica en **IDSC** (p. ej. Hábitat **59,4 %**) frente a estándares distritales | Tablero `/impacto` por entidad sin PII para focalizar refuerzo donde baja el indicador |

---

## 🎯 Capacidades del Producto (4 Vistas · 3 Roles)

| Ruta | Rol / Audiencia | Capacidades implementadas |
| --- | --- | --- |
| **`/login`** | **Todos los roles** | Autenticación con documento de identidad validado lógicamente (**6–10 dígitos** almacenados únicamente como hash `HMAC-SHA256`), contraseña (`scrypt`), cookie `HttpOnly` JWT (`HS256`), cambio de contraseña no bloqueante y **3 accesos demo de 1 clic** (cuando `DEMO_ACCOUNTS=1` y `NEXT_PUBLIC_APP_ENV !== "production"`). Sin acceso anónimo libre en UI. |
| **`/`** | **Servidor Público** | Cabina de micro-práctica de **1 a 10 turnos** (`MAX_SERVER_TURNS = 10`) con **cierre dinámico inteligente**: terminación temprana `abandoned` desde el turno 1 si hay agresión o lenguaje hostil grave, o `resolved` desde el turno 2+ al confirmar solución y P2.9. Voz `es-CO` anti-eco (`window.speechSynthesis.cancel()`), análisis opcional de presencia en cámara en tiempo real sin grabar video, reporte calibrado en 4 competencias + 2 alertas + reseña del ciudadano simulado (`citizenReview`), progreso personal (`Mi avance`) y roadmap por entidad. |
| **`/entidades`** | **Líder de Entidad** | Fábrica autónoma de escenarios desde **URL oficial** (`Firecrawl`, `onlyMainContent: true`, máx. `7.000` chars) o **texto de protocolo**. Incluye validación local anti-ruido (`src/lib/text-validation.ts`: anclas léxicas en español, repetición silábica y bloqueo de secuencias QWERTY) + **filtro semántico obligatorio con Gemini** que rechaza texto inventado o incoherente con **HTTP `422`** sin caer en mocks. |
| **`/impacto`** | **Alcaldía de Bogotá** | Tablero en vivo sin caché (`force-dynamic` + `no-store`) con banner *Última práctica registrada*, agregados por entidad y competencia **sin PII ni rankings individuales punitivos**, cruce con asistencia histórica 2026 (`seguimiento_2026_asistencias`, 18.289 registros anonimizados) y métricas de adopción/uso (`/api/uso`). |

### Las 4 Competencias Oficiales (Manual v3 · Escala `1,0 – 10,0`)

1. **Contener — Trato Humano y Empatía:** saludo, validación emocional, lenguaje respetuoso y tono calmado.
2. **Hacer — Claridad de Lenguaje:** pasos comprensibles sin jerga jurídica ni tecnicismos opacos.
3. **Reaccionar — Manejo de Tensión:** escucha activa y desescalamiento ante inconformidad o prisa.
4. **Solucionar — Resolución con Cierre (P2.9):** respuesta accionable y verificación explícita de que la persona entendió el paso siguiente.

---

## 🏗️ Arquitectura y Diagramas (Archify)

![Arquitectura del Sistema ConfIA](docs/diagramas/arquitectura-sistema.svg)

Todos los diagramas técnicos fueron generados con **Archify** en versión **HTML interactiva** (exploración con zoom, temas claro/oscuro y recorridos guiados) y **SVG vectorial** en [`docs/diagramas/README.md`](docs/diagramas/README.md):

| Diagrama | Propósito | SVG Estático | HTML Interactivo |
| --- | --- | --- | --- |
| **1. Arquitectura del Sistema** | Capas Next.js 15, API Routes, motor Gemini/Firecrawl, PostgreSQL y privacidad Ley 1581 | [Ver SVG](docs/diagramas/arquitectura-sistema.svg) | [Abrir HTML](docs/diagramas/arquitectura-sistema.html) |
| **2. Despliegue e Infraestructura** | Topología en producción (Vercel / Azure Container Apps), PostgreSQL (Neon / Azure), CI y SonarCloud | [Ver SVG](docs/diagramas/despliegue-infraestructura.svg) | [Abrir HTML](docs/diagramas/despliegue-infraestructura.html) |
| **3. Modelo Relacional SQL** | Las 5 tablas de `db/schema.sql`, claves foráneas, índices y separación PII vs. analítica | [Ver SVG](docs/diagramas/modelo-relacional-sql.svg) | [Abrir HTML](docs/diagramas/modelo-relacional-sql.html) |
| **4. Flujo de Práctica y Evaluación** | Máquina de estados de 1–10 turnos, cierre dinámico, evaluación paralela `Promise.allSettled` y P2.9 | [Ver SVG](docs/diagramas/flujo-practica-evaluacion.svg) | [Abrir HTML](docs/diagramas/flujo-practica-evaluacion.html) |

### Stack Tecnológico

- **Frontend y SSR:** Next.js 15 (App Router, `output: "standalone"`), React 19, TypeScript `strict: true`, Tailwind CSS v4, `@radix-ui/react-icons`, `motion` (`MotionConfig reducedMotion="user"`), tipografías `Jost` + `Open Sans`.
- **Contratos y Calibración:** Zod en [`src/lib/schemas.ts`](src/lib/schemas.ts) + función única de escala [`src/lib/scoring.ts`](src/lib/scoring.ts).
- **Motor IA y Scraping:** Google Gemini API (`GEMINI_MODEL=gemini-3.5-flash-lite`, `responseMimeType: "application/json"`, timeout `12s`, máximo `1` reintento) + Firecrawl (`7.000` chars máx.).
- **Persistencia:** PostgreSQL 16 con `pg` SQL directo (`src/lib/db.ts`, SSL automático en hosts remotos).

---

## 🔌 Mapa de API y Base de Datos

### Endpoints (`src/app/api/*`)

| Dominio | Rutas | Función principal |
| --- | --- | --- |
| **Autenticación** | `POST /api/auth/login` · `POST /api/auth/logout` · `GET /api/auth/me` · `POST /api/auth/change-password` · `GET /api/auth/demo-accounts` · `POST /api/auth/demo-login` | Login por documento (`HMAC-SHA256`) + `scrypt`, emisión de cookie JWT `HttpOnly`, cambio de clave y demos controlados por entorno |
| **Cabina y Voz** | `POST /api/chat` · `POST /api/evaluate` · `POST /api/voice/tts` · `POST /api/voice/gesture` · `POST /api/voice/transcribe` | Simulación ciudadana (1–10 turnos y cierre dinámico), evaluación + coach en paralelo (`maxDuration = 30`), audio, presencia visual sin video almacenado y transcripción |
| **Fábrica y Catálogo** | `GET /api/entities` · `GET /api/scenarios` · `POST /api/scenarios/generate` | Catálogo sin caché (`force-dynamic`) y generación de escenarios desde URL (Firecrawl) o texto validado (`422` si no es protocolo válido, `maxDuration = 30`) |
| **Progreso e Impacto** | `GET /api/roadmap` · `GET /api/leaderboard` · `GET /api/me/progress` · `GET /api/dashboard` · `GET /api/seguimiento` · `GET /api/uso` | Avance por niveles, metas personales, tablero institucional sin PII (`force-dynamic`), serie histórica 2026 y métricas de uso |

### Esquema Relacional (`db/schema.sql` — 5 Tablas)

| Tabla | Rol | Protección de datos |
| --- | --- | --- |
| `entities` | Entidades distritales participantes y estándares | Catálogo público distrital |
| `scenarios` | Retos por entidad, canal (`presencial`/`virtual`), dificultad y origen | Generados por seed o `/entidades` |
| `users` | Cuentas autenticadas por rol (`servidor`, `lider`, `alcaldia`) | `document_hash` (`HMAC-SHA256` con `AUTH_PEPPER`) + `password_hash` (`scrypt`); jamás documento en claro |
| `practice_sessions` | Resultados calibrados, alertas binarias, turnos, `end_reason` y feedback | `participant_key` opaco y `server_name` alias visible; cero PII |
| `seguimiento_2026_asistencias` | Consolidado oficial 2026 de capacitaciones (**18.289** asistencias) | Registros anonimizados agregados por entidad y modalidad |

---

## 🔒 Privacidad (Ley 1581) e Invariantes Técnicas

1. **Privacy by Design (Ley 1581 de 2012):**
   - El documento de identidad entra únicamente por `/api/auth/*` y se transforma en hash irreversible `HMAC-SHA256` (`document_hash`) antes de persistirse.
   - **Prohibido** almacenar documentos en texto plano, correos electrónicos o teléfonos en PostgreSQL, logs o en `practice_sessions.server_name`.
   - El análisis de cámara evalúa postura y presencia en tiempo real **sin grabar ni almacenar video o imágenes**.
2. **Fórmula única de evaluación (`src/lib/scoring.ts`):**
   - `scaleRawScore(raw)`: `Math.round((1 + (clamped / 4) * 9) * 10) / 10` (`0..4` → `1,0..10,0`).
   - Umbral de alertas binarias: `ALERT_THRESHOLD = 0.6`.
3. **Fail-Soft Parallelism en `/api/evaluate`:**
   - Ejecuta `evaluateWithGemini` y `generateCoachFeedback` en paralelo con `Promise.allSettled`; si falla el Coach, nunca se pierden los 4 puntajes ni el guardado en PostgreSQL.
4. **Degradación limpia y lecturas frescas:**
   - Si falta `GEMINI_API_KEY` o `FIRECRAWL_API_KEY` en local, los módulos degradan limpiamente con [`src/lib/mocks.ts`](src/lib/mocks.ts) (excepto el filtro estricto de texto inventado en `/entidades`, que exige protocolo válido y responde `422`).
   - `GET /api/entities` y `GET /api/dashboard` exportan `dynamic = "force-dynamic"` y el cliente consulta con `cache: "no-store"`.
5. **Alcance acotado de producto (N11):**
   - Sin OAuth externo, recuperación por SMS/correo, motores de voz WebRTC/ElevenLabs/OpenAI Realtime, segundas bases analíticas ni conversaciones ilimitadas.

---

## 💰 Sostenibilidad y Modelo de Costos

Análisis financiero completo para el ente evaluador y jurídico en [`docs/MODELO-DE-COSTOS-EVALUADOR.md`](docs/MODELO-DE-COSTOS-EVALUADOR.md) y detalle técnico en [`docs/COSTOS-PROYECTO.md`](docs/COSTOS-PROYECTO.md) (TRM de referencia: `COP 3.536,96 / USD`, `USD 0` en licencias de software).

| Concepto / Escenario | Volumen mensual | Costo mensual estimado | Costo unitario por práctica |
| --- | --- | --- | --- |
| **Costo variable de IA (Gemini 3.5 Flash Lite)** | Por sesión (~4,7 turnos promedio) | — | **USD 0,0263 (`COP 93`)** *(o `COP 17` sin cámara)* |
| **Piloto controlado (2–4 entidades)** | 1.500 prácticas/mes (120–250 servidores) | **USD 115,09 – 367,09/mes** | **`COP 271 – 866`** |
| **Despliegue distrital (10–15 entidades)** | 15.000 prácticas/mes (~2.500 servidores) | **USD 632,95 – 1.352,95/mes** | **`COP 149 – 319`** |
| **TCO Año 1 (Infraestructura + IA + Operación)** | Piloto o escala distrital | **COP 15,87 M – 39,30 M/año** | *(USD 4.488 – 11.112/año)* |

---

## 🚀 Quick Start Local y Despliegue

### Opción A — Docker Compose (App + PostgreSQL 16 en un comando)

```bash
cp .env.example .env
# Define POSTGRES_PASSWORD, JWT_SECRET (>=32 chars), AUTH_PEPPER (>=32 chars) y opcionalmente GEMINI_API_KEY / FIRECRAWL_API_KEY
docker compose up --build
```

La aplicación queda disponible en `http://localhost:3000`.

### Opción B — Desarrollo Local con PostgreSQL Docker / Local (`pnpm`)

```bash
pnpm install
cp .env.example .env.local
pnpm db:dev          # Levanta PostgreSQL local y carga esquema + datos iniciales
pnpm db:demo-users   # Siembra cuentas demo para /login (requiere DEMO_USER_PASSWORD)
pnpm db:seed-cohort  # (Opcional) Siembra cohorte sintética de 250 servidores sin PII para analítica
pnpm dev
```

### Opción C — Base de Datos Compartida en la Nube (Neon / Supabase / Azure PostgreSQL)

Configura `DATABASE_URL` en `.env.local` (SSL automático para hosts remotos en `src/lib/db.ts`) y ejecuta:

```bash
pnpm db:schema && pnpm db:seed && pnpm db:demo-users
```

Para reiniciar esquema + seed base en cualquier momento: `pnpm db:reset`.

### Variables de Entorno (`.env.example`)

| Variable | Obligatoria | Propósito |
| --- | --- | --- |
| `DATABASE_URL` | Sí | Cadena de conexión PostgreSQL (local, Neon, Supabase o Azure) |
| `POSTGRES_PASSWORD` | En Docker local | Contraseña del contenedor PostgreSQL en `docker-compose.yml` |
| `JWT_SECRET` | Sí (con Auth) | Secreto `>= 32` caracteres para firmar cookies JWT `HS256` |
| `AUTH_PEPPER` | Sí (con Auth) | Secreto `>= 32` caracteres para hash `HMAC-SHA256` del documento |
| `GEMINI_API_KEY` | Recomendada | Clave de Google Gemini API (sin ella usa mocks locales excepto filtro estricto) |
| `GEMINI_MODEL` | Opcional | Modelo por defecto: `gemini-3.5-flash-lite` |
| `GEMINI_MAX_OUTPUT_TOKENS` | Opcional | Límite de tokens de salida por llamada (default `800`) |
| `GEMINI_TOKEN_BUDGET` | Opcional | Presupuesto de tokens por sesión (default `50000`) |
| `FIRECRAWL_API_KEY` | Opcional | Clave de Firecrawl para ingesta de URLs oficiales en `/entidades` |
| `NEXT_PUBLIC_APP_ENV` | Recomendada | `development` \| `demo` \| `production` |
| `DEMO_ACCOUNTS` | Solo demo | `1` habilita botones rápidos de 1 clic en `/login` (desactivado si `production`) |
| `DEMO_USER_PASSWORD` | Solo seed demo | Contraseña asignada a las cuentas sembradas por `pnpm db:demo-users` |

### Verificación y Pruebas

```bash
pnpm typecheck   # Validación estricta TypeScript
pnpm lint        # ESLint sobre el proyecto
pnpm test        # Suite de pruebas unitarias, auth, API y cliente
pnpm build       # Compilación standalone de Next.js 15
pnpm test:smoke  # Smoke checks sobre endpoints críticos (con servidor arriba)
```

### Despliegue (Vercel Demo y Producción Institucional Azure)

- **Demo Hackathon:** desplegada en [`confia-govtech.vercel.app`](https://confia-govtech.vercel.app/) con `NEXT_PUBLIC_APP_ENV=demo` y `DEMO_ACCOUNTS=1`.
- **Producción Institucional:** contenedor `node:22-alpine` (`Dockerfile`, `output: "standalone"` en puerto `3000`) listo para **Azure Container Apps** + **Azure Database for PostgreSQL Flexible Server**, detallado en [`docs/diagramas/despliegue-infraestructura.svg`](docs/diagramas/despliegue-infraestructura.svg) y [`docs/MODELO-DE-COSTOS-EVALUADOR.md`](docs/MODELO-DE-COSTOS-EVALUADOR.md).

---

## 📚 Documentación Clave

- [`docs/CONTEXTO-MAESTRO.md`](docs/CONTEXTO-MAESTRO.md) — Diagnóstico oficial, necesidades N1–N13 y criterios de aceptación.
- [`docs/insumos-hackaton-govtech.md`](docs/insumos-hackaton-govtech.md) — Evidencia cuantitativa completa 2025–2026 y Manual v3.
- [`docs/diagramas/README.md`](docs/diagramas/README.md) — Índice de los 4 diagramas Archify (HTML interactivos + SVG).
- [`docs/MODELO-DE-COSTOS-EVALUADOR.md`](docs/MODELO-DE-COSTOS-EVALUADOR.md) — Modelo financiero y TCO para evaluación jurídica/técnica.
- [`docs/COSTOS-PROYECTO.md`](docs/COSTOS-PROYECTO.md) — Desglose unitario de consumo de tokens y endpoints.
- [`docs/AUTH.md`](docs/AUTH.md) — Arquitectura de autenticación por hash, roles y políticas Ley 1581.
- [`docs/PROMPT-FIGMA.md`](docs/PROMPT-FIGMA.md) — Sistema visual Bogotá (60-30-10) y especificación de pantallas.
- [`docs/CI-SONAR.md`](docs/CI-SONAR.md) — Reglas del Quality Gate de GitHub Actions + SonarCloud.
- [`AGENTS.md`](AGENTS.md) · [`CLAUDE.md`](CLAUDE.md) · [`CONTRIBUTING.md`](CONTRIBUTING.md) · [`docs/CONTEXTO-COLABORADORES.md`](docs/CONTEXTO-COLABORADORES.md) — Reglas de ingeniería y propiedad de archivos.

---

## 👥 Equipo

| Integrante | GitHub | Foco principal |
| --- | --- | --- |
| **Joseph Nicolas** | [@joseph12n](https://github.com/joseph12n) | Arquitectura, Contratos Zod, Seguridad/Auth, Base de Datos, CI/CD, Infraestructura y Merges |
| **Juan Felipe** | [@felipe97rg](https://github.com/felipe97rg) | Evaluación Calibrada, Coach Cualitativo, Datos Semilla y Verificación de APIs |
| **Juan Manuel** | [@TheJuanRojasR](https://github.com/TheJuanRojasR) | Simulador Ciudadano Gemini, Cabina de Voz/Cámara y Fábrica Autónoma (Firecrawl) |
| **Kevin Santiago** | [@KevinSRDev](https://github.com/KevinSRDev) | Sistema Visual Bogotá, Cabina UI, `/entidades` y Tablero `/impacto` |

> Si algún commit aparece atribuido al autor equivocado en vistas antiguas, consulta el mapeo en [`.mailmap`](.mailmap) o los trailers `Co-authored-by`.
