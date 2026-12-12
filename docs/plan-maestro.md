# ConfIA — Plan Maestro de Desarrollo Unificado (GovTech Hackathon 2026)

> **Documento único de verdad del plan de ejecución (escrito para la hora 0).** Unifica la arquitectura de 24 horas de **ConfIA** con los insumos oficiales de la Secretaría General de la Alcaldía de Bogotá (`docs/insumos-hackaton-govtech.md`: Consolidado 2026, Informe FT-177 2025, Manual de Servicio a la Ciudadanía v3 — Directiva 010 de 2025) y los hallazgos agregados del seguimiento 2026 de *Cuidadores de la Confianza* (sin enlaces ni datos personales expuestos, en cumplimiento de la Ley 1581 de 2012). **El repo ya está scaffolded;** el estado real está en `docs/CONTEXTO-COLABORADORES.md` y la jerarquía documental en `docs/CONTEXTO-MAESTRO.md`.

---

## 1. Ficha Ejecutiva del Proyecto

| Campo | Definición |
| :--- | :--- |
| **Nombre del producto** | **ConfIA** — Gimnasio Diario de *Cuidadores de la Confianza* |
| **Evento** | GovTech Hackathon 2026 — Universidad del Rosario (Sede Claustro, Bogotá) |
| **Track / Reto oficial** | **Empleabilidad — Alcaldía de Bogotá** (`https://latamgovtech.com/hackathon/retos`) · Estrategia *Cuidadores de la Confianza* |
| **Formato y límite** | 24 horas presenciales (~15–16 h efectivas) · Equipo de 4 personas (**Joseph, Juan Manuel, Juan Felipe, Kevin**) |
| **Entregables oficiales** | 1) Repositorio público en GitHub · 2) Demo funcional en HTTPS (Vercel) · 3) Video pitch en YouTube *(confirmar tope: 2 o 3 min)* |
| **Stack objetivo (Alcaldía)** | Next.js (App Router, React + Node.js) + TypeScript + Tailwind CSS + `lucide-react` + Zod + Recharts + PostgreSQL (Neon/Supabase) + Vercel (HTTPS) + Docker/Kubernetes/Azure documentados |
| **Motores de IA (Activos)** | **Google Gemini (`gemini-2.5-flash`)** (ciudadano simulado + evaluador calibrado + coach comparativo + generador de escenarios) · **Firecrawl** (ingesta de URLs oficiales, créditos activos) |

---

## 2. Base Oficial del Reto (Evidencia Real de la Alcaldía de Bogotá)

> **Diferencial ganador:** ConfIA no parte de supuestos genéricos; responde directamente a la evidencia cuantitativa del **seguimiento 2026 de Cuidadores de la Confianza** (5.773 servidores, 116 sesiones, 18.289 asistencias, 58 entidades), el **Informe FT-177 (2025)** y el **Manual de Servicio a la Ciudadanía v3 (Directiva 010 de 2025)**.

### 2.1. Hallazgos Clave que Justifican ConfIA (Datos Agregados 2025–2026)

1. **La mayoría asiste una sola vez y no construye hábito:** De **5.773** servidores entrenados en 2026, el **57 %** asistió a una sola sesión (mediana = 1; promedio = 3,16). Solo el **28 %** (1.621) está listo para certificarse (≥ 3 sesiones, regla inferida de los datos), mientras **886 personas tienen 2 sesiones** (a una sola acción de certificarse: activarlas subiría certificaciones en **+55 %**).
2. **Los cursos asincrónicos pasivos no retienen:** El retorno en modalidad asincrónica es de apenas **11 %** (vs. 51 % virtual sincrónica y 30 % presencial). Por eso ConfIA **no es otro LMS pasivo**, sino una micro-práctica conversacional activa de 2 minutos.
3. **La satisfacción y el quiz actual están en el techo y no miden cambio real:** El **97,7 %** califica 4 o 5 en satisfacción (media 4,70–4,76) y el quiz de 5 preguntas promedia **4,43 / 5** (59 % puntaje perfecto). Ninguno discrimina dominio real ni predice retorno. Por eso ConfIA separa el chat de la medición usando un evaluador calibrado independiente (**Google Gemini** con rúbrica estricta) para calificar comportamiento real en ventanilla.
4. **Brechas enormes entre entidades (autonomía necesaria):** La tasa de certificación varía desde **92 %** (Subred Centro Oriente) hasta **2–3 %** (Personería, Subred Sur), y entidades grandes con alto volumen certifican por debajo del promedio (SDG 23 %, SED 17 %, SDP 20 %). El seguimiento 2026 muestra **56 % de vinculación por contratación**; el FURAG/FT-177 señala alta rotación de personal, interferencia con la carga laboral y falta de involucramiento de líderes.
5. **Brechas de campo en atención (FT-177 Monitoreo Cliente Incógnito):**
   - **Encuesta de necesidades (n=258):** Inteligencia emocional y manejo de estrés (**18 %**), Enfoque diferencial / discapacidad / género / ciudadanos difíciles (**14 %**), Humanización y protocolos (**9 %**).
   - **Protocolos en módulo (Tabla 3):** Baja confirmación de claridad y completitud de la orientación (**P2.9: 65 % en Alcaldías Locales, 72 % en Otras Entidades**), saludo cordial (**70 % en Otras Entidades**) y trato por nombre (**68 % en Alcaldías Locales**).
   - **Atención diferencial (Tabla 4, medición 2024 con el Manual vigente entonces; hoy v3):** Conocimiento del Manual **68 % en Alcaldías Locales, 70 % en Otras Entidades**; persona mayor (**68 % en Otras Entidades**), población campesina (**65 % en Alcaldías Locales**) y comunidades étnicas (**74 % en Red CADE / Alcaldías Locales**).
   - **Entidades priorizadas oficialmente en FT-177 (§4.2):** **Secretaría Distrital del Hábitat** (IDSC más bajo: 59,4 %), **Alcaldías Locales** (77 % diferencial, 65 % en P2.9) y **Secretaría General — Red CADE (SuperCADE)** (referente operativo: 96 % protocolos, foco de socialización de la Directiva 010 de 2025).

### 2.2. Marco Normativo y 4 Ejes del Modelo de Servicio

- **Marco normativo aplicable (Manual v3 + normas transversales):** CONPES D.C. 03 de 2019 (PPDSC), Decreto Distrital 847 de 2019, Decreto Distrital 293 de 2021, Decreto Distrital 542 de 2023, **Directiva 010 de 2025 (Manual v3)**, Ley 1755 de 2015 (Derecho de Petición), Ley 1712 de 2014 (Transparencia), **Ley 1581 de 2012 (Protección de Datos Personales)** y Resolución 1519 de 2020 (MinTIC — Accesibilidad). *La Ley 1581 y la Directiva 010 son marco aplicable; no todas estas normas aparecen en la tabla de normatividad del Capítulo I del Manual.*
- **Alineación de las 4 competencias de ConfIA con los 4 ejes del Modelo de Servicio (FT-177 §3.4) y el Manual v3 (§1.3 y §2.2):**
  1. **Contener → `empathy` (Empatía, trato digno y enfoque diferencial):** Valida emociones sin prejuicios, aplica trato preferencial/incluyente (persona mayor, discapacidad, género, nombre identitario, víctimas, migrantes).
  2. **Hacer → `clarity` (Lenguaje claro e incluyente):** Voz activa, palabras cotidianas, sin legalismos ni jerga interna, estructura clara (introducción, cuerpo, cierre).
  3. **Reaccionar → `deescalation` (Inteligencia emocional y manejo de tensión):** Contención ante ciudadanos inconformes, agresivos o en crisis sin ponerse a la defensiva ni culpar a otra área.
  4. **Solucionar → `resolution` (Orientación resolutiva y confirmación P2.9):** Entrega ruta concreta/competencia institucional correcta y **confirma con el ciudadano** que la información quedó clara para evitar reprocesos.

### 2.3. Matriz de Trazabilidad: Jurado → ConfIA

| Criterio oficial del jurado | Cómo lo resuelve y demuestra ConfIA en la demo |
| :--- | :--- |
| **1. El servidor practica y refuerza lo aprendido en su trabajo diario.** | **Cabina de micro-práctica de 2 min (`/`):** 3–4 turnos realistas de ventanilla por voz (`es-CO`) o teclado con un ciudadano bogotano simulado + feedback inmediato *Lo que dijiste vs. Cómo decirlo mejor* + 1 micro-hábito. |
| **2. Las entidades siguen la estrategia por su cuenta y la Alcaldía mide si cambia la atención.** | **Autonomía (`/entidades`):** cada entidad crea escenarios propios en 30 s desde una URL oficial (Firecrawl) o texto de protocolo.<br>**Medición real (`/impacto`):** evaluación objetiva separada del chat (Gemini calibrado: 4 puntajes + 2 alertas) en PostgreSQL, superando encuestas saturadas (97,7 %) y mostrando evolución por competencia, entidad y brecha prioritaria (sin exponer PII). |
| **3. Montable sobre tecnología de la Alcaldía (Node.js/Python, React/Angular, PostgreSQL/MongoDB; Docker, K8s y Azure documentados).** | **Next.js (React + Node.js) + PostgreSQL**, `Dockerfile` multi-stage, `docker-compose.yml` y arquitectura objetivo en `README.md` para **Azure Container Apps / AKS + Azure Database for PostgreSQL + Azure Key Vault**. |

---

## 3. Alcance Estricto (Disciplina de 24 Horas)

### Qué SÍ construimos (MVP cerrado)
- **Acceso y registro seguro por rol (`/login` — planificado):** Ingreso por documento de identidad (validación lógica 6–10 dígitos, guardado solo como hash `HMAC-SHA256`), contraseña (`scrypt`), código institucional opcional por entidad + 3 cuentas demo de 1 clic (`Servidor Público` · `Líder de Entidad` · `Alcaldía de Bogotá`) y botón *Cerrar sesión* en el header.
- **Cabina de entrevista tú a tú (Voz + Teclado):** Interfaz institucional sobria, botón manual *Hablar / Detener* (`Web Speech API es-CO` STT + TTS blindado anti-eco) que vuelca al input editable.
- **Evaluador de Confianza:** 4 puntajes calibrados (1.0–10.0) + 2 alertas binarias + tabla *"Lo que dijiste vs. Cómo decirlo mejor"* + guardado en PostgreSQL (solo datos agregados/alias, cero PII).
- **Fábrica de escenarios por entidad:** Generación desde URL oficial (Firecrawl con recorte a 7,000 chars) o desde texto pegado, con vista previa editable y guardado en PostgreSQL.
- **Dashboard de impacto en tiempo real (sin caché):** Historial semilla realista de 4 semanas para las 3 entidades priorizadas (**Red CADE / SuperCADE**, **Alcaldías Locales**, **Secretaría Distrital del Hábitat**) + banner **"Última práctica registrada"** + Semana 4 liviana (3 sesiones).
- **Paquete institucional Alcaldía + QA:** `Dockerfile`, `docker-compose.yml`, arquitectura Azure/AKS en `README.md` y smoke tests (`tests/smoke-api.mjs`).

### Qué NO construimos (Prohibido durante las 24h)
- ❌ OAuth externo, recuperación por correo/SMS ni almacenamiento de documentos en texto plano, correos o teléfonos (privacidad por diseño — Ley 1581 de 2012).
- ❌ Motores de voz en streaming costosos (WebRTC, ElevenLabs, OpenAI Realtime).
- ❌ Segunda base de datos analítica (ClickHouse/MotherDuck) duplicando PostgreSQL.
- ❌ Conversaciones abiertas infinitas (siempre 3–4 turnos + botón *Finalizar y Evaluar*).
- ❌ PWA offline, notificaciones push, gradientes neón/AI-slop ni animaciones en Canvas/WebGL.

---

## 4. Kit de Skills, Sistema Visual y Patrones de Diseño

### 4.1. Kit Curado de Agent Skills (Instalar en Hora 0 · Máximo 3–4 para no saturar contexto)

| Skill / Repo | Para qué delimita el trabajo | Comando (`npx skills`) |
| :--- | :--- | :--- |
| **Impeccable** (`pbakaus/impeccable`) | Elimina el *"AI slop"* (gradientes morados, cards anidadas, baja jerarquía) y mejora contraste/tipografía. | `npx skills add pbakaus/impeccable` |
| **Vercel Agent Skills** (`vercel-labs/agent-skills`) | `vercel-react-best-practices` (`Promise.allSettled`, cero waterfalls) + `web-design-guidelines` (`tabular-nums`, `focus-visible`, ARIA). | `npx skills add vercel-labs/agent-skills` |
| **Supabase Postgres Best Practices** (`supabase/agent-skills`) | Diseño limpio de las 3 tablas PostgreSQL, índices (`entity_id`, `created_at`) y agregaciones rápidas. | `npx skills add supabase/agent-skills --skill supabase-postgres-best-practices` |
| **Emil Design Eng** *(opcional)* | Micro-animaciones precisas (`150ms ease-out`, solo `transform`/`opacity`). | `npx skills add emilkowalski/skills --skill emil-design-eng` |

### 4.2. Sistema Visual Delimitado (Anti-"AI Slop" · Estética Cívica Institucional)
- **Referencia:** Claridad editorial de **GOV.UK** + precisión de **Linear**. Cero gradientes neón, cero cards dentro de cards.
- **Tokens de color:** Fondo `#F8FAFC` · Superficie `#FFFFFF` con borde `1px solid #E2E8F0` · Texto `#0F172A` / `#475569` · Acento primario `#1E3A8A` (hover `#1E40AF`) · Acento cívico puntual `#D97706` · Semántica: Positivo `>= 7.5` (`#059669` / `#ECFDF5`), Intermedio `5.0–7.4` (`#D97706` / `#FFFBEB`), Crítico `< 5.0` o alerta `>= 0.6` (`#DC2626` / `#FEF2F2`).
- **Tipografía:** `Plus Jakarta Sans` o `Geist` (`next/font/google`) + **`tabular-nums`** obligatorio en puntajes, KPIs y contadores.
- **Micro-interacciones:** Transiciones `150ms ease-out` solo en `transform`/`opacity`; indicador de voz en **CSS puro** respetando `prefers-reduced-motion`.

### 4.3. Patrones de Arquitectura
1. **Contract-First (Zod):** Fuente única de verdad en `src/lib/schemas.ts`.
2. **Mocks Desbloqueadores en Hora 1:** Los 6 endpoints nacen devolviendo fixtures válidos según Zod.
3. **Evaluación Calibrada Separada del Chat:** `evaluateSession` ejecuta **Gemini API JSON estricto** bajo el normalizador único `src/lib/scoring.ts`.
4. **Fail-Soft Parallelism:** `Promise.allSettled` en `/api/evaluate` (si falla el Coach cualitativo, nunca se pierden los 4 puntajes ni el guardado).
5. **Structured Output Hardening:** Tool Use forzado o `parseJsonSafe()` (limpia *code fences*, recorta `{...}`, valida Zod + 1 reintento).
6. **No-Cache Reads + Bounded Writes:** `export const dynamic = 'force-dynamic'` + `cache: 'no-store'` en lecturas; `export const maxDuration = 30` en `/api/evaluate` y `/api/scenarios/generate`.

---

## 5. Directorio Central de Links y Rutas Oficiales

### 5.1. Evento y Fuentes Oficiales de la Alcaldía
- **Retos Oficiales GovTech:** https://latamgovtech.com/hackathon/retos
- **Estrategia / Página oficial Secretaría General:** https://secretariageneral.gov.co/node/33347/
- **Portal Bogotá / SDQS:** https://bogota.gov.co/ · https://bogota.gov.co/sdqs/crear-peticion
- **Secretaría Distrital del Hábitat:** https://www.habitatbogota.gov.co/
- **Secretaría Distrital de Gobierno (Alcaldías Locales):** https://www.gobiernobogota.gov.co/
- **Secretaría Distrital de Movilidad / Salud:** https://www.movilidadbogota.gov.co/consulta-de-comparendos · https://www.saludcapital.gov.co/
- **Documentación Stack:** [Google Gemini API](https://ai.google.dev/gemini-api/docs) · [Firecrawl Scrape](https://docs.firecrawl.dev/api-reference/endpoint/scrape) · [Neon](https://neon.tech/docs) · [Vercel `maxDuration`](https://vercel.com/docs/functions/configuring-functions/duration) · [Azure Container Apps](https://learn.microsoft.com/en-us/azure/container-apps/overview)

### 5.2. Mapa Rápido de Rutas Internas

| Ruta URL | Función | Archivo | Dueño |
| :--- | :--- | :--- | :--- |
| `/` | Cabina de Práctica + Reporte *(Servidor Público)* | `src/app/page.tsx` | Joseph |
| `/entidades` | Fábrica Autónoma de Escenarios *(Líder de Entidad)* | `src/app/entidades/page.tsx` | Juan Manuel |
| `/impacto` | Tablero de Evolución *(Alcaldía de Bogotá)* | `src/app/impacto/page.tsx` | Juan Felipe |
| `GET /api/entities` | Entidades y escenarios (`force-dynamic`) | `src/app/api/entities/route.ts` | Juan Manuel |
| `POST /api/scenarios/generate` | Borrador desde URL (Firecrawl) o texto (`maxDuration = 30`) | `src/app/api/scenarios/generate/route.ts` | Juan Manuel |
| `POST /api/scenarios` | Publicar escenario en PostgreSQL | `src/app/api/scenarios/route.ts` | Juan Manuel |
| `POST /api/chat` | Turno del ciudadano simulado (Gemini API) | `src/app/api/chat/route.ts` | Juan Manuel |
| `POST /api/evaluate` | Evaluador Gemini + Coach Gemini + BD (`maxDuration = 30`) | `src/app/api/evaluate/route.ts` | Juan Felipe |
| `GET /api/dashboard` | Última práctica, KPIs, series y brecha (`force-dynamic`) | `src/app/api/dashboard/route.ts` | Juan Felipe |

---

## 6. Modelo de Datos y Contratos

### 6.1. PostgreSQL (3 Tablas + Seed Reseteable `pnpm db:reset`)
- **`entities`**: `id`, `slug` (UNIQUE), `name`, `description`, `created_at`
  - *Seed priorizado (FT-177):* **Red CADE (SuperCADE)**, **Alcaldías Locales**, **Secretaría Distrital del Hábitat**.
- **`scenarios`**: `id`, `entity_id` (FK, índice), `title`, `tramite_context`, `citizen_persona`, `initial_message`, `protocol_points_json`, `source_url`, `created_at`
  - *6 escenarios semilla + 1 obligatorio (N5) basados en brechas reales:* (1) Persona mayor con devolución de documentos en SuperCADE (enfoque diferencial + confirmación P2.9), (2) Ciudadano en crisis por demora de respuesta en Alcaldía Local (desescalamiento + Ley 1755), (3) Trámite de subsidio de vivienda explicado con tecnicismos en Hábitat (lenguaje claro), (4) Persona migrante o con discapacidad solicitando ruta de atención (accesibilidad + Manual v3), (5) Queja por fila y "ping-pong" entre ventanillas (orientación resolutiva), (6) Ciudadano inconforme en feria territorial / SuperCADE móvil, (7) Persona campesina o de comunidad étnica solicitando orientación (enfoque diferencial). *Multicanal (N12) es piloto: 1 escenario virtual y 1 telefónico.*
- **`practice_sessions`**: `id`, `entity_id` (FK, índice), `scenario_id` (FK), `server_name` *(alias/nombre demo editable, sin PII real)*, `transcript_json`, `score_empathy`, `score_clarity`, `score_deescalation`, `score_resolution`, `flag_defensive_prob`, `flag_no_route_prob`, `evaluation_engine` (`gemini` | `mock`), `feedback_json`, `created_at` (índice).
  - *Seed:* ~30 sesiones en 4 semanas (**Semana 4 con solo 3 sesiones** para que la entrevista en vivo mueva visiblemente la gráfica) + script `pnpm db:reset` para limpiar pruebas antes de grabar el video.

### 6.2. Variables de Entorno
`DATABASE_URL` · `GEMINI_API_KEY` · `GEMINI_MODEL` · `FIRECRAWL_API_KEY` *(créditos activos; setup: `npx -y firecrawl-cli@latest setup build --browser`)*

---

## 7. Prompts Listos para la Hackatón

### 7.1. Prompt 0 — Prompt Maestro de Arranque (Hora 0 desde repo vacío)

```text
Vamos a construir desde cero "ConfIA", un MVP web para la GovTech Hackathon 2026 (Track Empleabilidad — Alcaldía de Bogotá, Estrategia Cuidadores de la Confianza).

CONTEXTO OFICIAL (lee docs/insumos-hackaton-govtech.md si está en el repo):
- En 2026, 57% de los 5.773 servidores entrenados asistió solo 1 vez, la modalidad asincrónica tiene 11% de retorno, y las encuestas de satisfacción (97,7% en 4-5) y quizzes (4,43/5) están saturados y no miden cambio real en ventanilla.
- El Modelo de Servicio tiene 4 ejes (Contener, Hacer, Reaccionar, Solucionar) y el Manual v3 (Directiva 010 de 2025) exige lenguaje claro e incluyente, enfoque diferencial y confirmación de claridad (P2.9).
- Las 3 entidades priorizadas en el Informe FT-177 son: Red CADE (SuperCADE), Alcaldías Locales y Secretaría Distrital del Hábitat.

OBJETIVO DEL MVP (4 vistas con acceso por rol en `/login` + 3 cuentas demo de 1 clic y botón *Cerrar sesión* en el header):
0. "/login" (Acceso y Registro Seguro): Documento (6–10 dígitos, guardado solo como hash HMAC-SHA256), contraseña (scrypt), código institucional opcional + 3 botones demo para el jurado.
1. "/" (Servidor Público): Elegir entidad, escenario y alias de servidor (default editable: "Camila Rojas — Red CADE") -> entrevista de 3-4 turnos (iniciando siempre con initial_message como mensaje 0; al turno 4 destacar "Finalizar y Evaluar") con interfaz híbrida Voz (Web Speech API es-CO push-to-talk que vuelca al input editable + TTS) y teclado -> reporte del Evaluador de Confianza (4 puntajes 1.0-10.0, 2 alertas binarias, tabla "Lo que dijiste vs. Cómo decirlo mejor" y 1 micro-hábito).
2. "/entidades" (Líder de Entidad): Crear escenario desde URL oficial (Firecrawl, onlyMainContent: true, máx 7,000 chars) o texto de protocolo -> previsualizar y editar -> publicar en PostgreSQL (POST /api/scenarios).
3. "/impacto" (Alcaldía de Bogotá): Dashboard sin caché (cache: 'no-store') con banner superior "Última práctica registrada", KPIs, evolución semanal de 4 competencias con Recharts (Semana 4 liviana con 3 sesiones semilla), comparativa entre entidades y tarjeta de brecha prioritaria.

SISTEMA VISUAL Y BLINDAJES TÉCNICOS:
- Estética cívica sobria (GOV.UK + Linear): fondo #F8FAFC, superficies #FFFFFF con borde 1px #E2E8F0, texto #0F172A/#475569, acento #1E3A8A, detalle #D97706, semántica #059669 / #D97706 / #DC2626. Cero gradientes neón ni cards anidadas. `tabular-nums` en todos los números.
- Next.js App Router + TS + Tailwind + lucide-react + Zod + Recharts + PostgreSQL (3 tablas: entities, scenarios, practice_sessions; cero PII real por Ley 1581 de 2012).
- `export const dynamic = 'force-dynamic'` en GET /api/dashboard y GET /api/entities.
- `export const maxDuration = 30` en POST /api/evaluate y POST /api/scenarios/generate.
- `src/lib/ai/gemini-client.ts`: usa GEMINI_MODEL desde env + `responseMimeType: "application/json"` + parseJsonSafe() con 1 reintento.
- `src/lib/scoring.ts`: fórmula única `Math.round((1 + (raw / 4) * 9) * 10) / 10` (0..4 -> 1.0..10.0) y alertas >= 0.6.
- `POST /api/evaluate`: Promise.allSettled([evaluateWithGemini, generateCoachFeedback]) para nunca bloquear los puntajes si falla el coach.
- Voz (Web Speech API): `window.speechSynthesis.cancel()` al presionar Hablar, enviar texto o cambiar vista; escuchar `onvoiceschanged` para voz en español y fijar `lang = 'es-CO'`.

ORDEN DE EJECUCIÓN (Hora 0-1):
1. Crea `src/lib/schemas.ts`, `src/lib/scoring.ts`, `db/schema.sql`, `db/seed.ts` (con comando `pnpm db:reset`) y los 6 endpoints en `src/app/api/**` devolviendo mocks válidos según Zod.
2. Luego conecta PostgreSQL, Gemini API y Firecrawl de forma incremental verificando compilación TS.
```

### 7.2. Prompt 1 — Ciudadano Simulado (`POST /api/chat` · Gemini API)
```text
Eres un ciudadano real de Bogotá atendido en una ventanilla o línea de servicio de "{{entity_name}}".

CONTEXTO DEL TRÁMITE: {{tramite_context}}
TU PERFIL Y SITUACIÓN: {{citizen_persona}}

REGLAS ESTRICTAS:
1. Español natural de Bogotá, respetuoso pero humanamente frustrado si te hacen perder el tiempo o usan jerga incomprensible.
2. Máximo 2 a 3 frases cortas y habladas (< 55 palabras). Prohibido listas, viñetas, asteriscos, emojis o Markdown (se leerá en voz alta).
3. Reacción dinámica:
   - Si el servidor muestra empatía, habla claro y da un paso concreto: baja la tensión y agradece o pregunta un último detalle.
   - Si usa tecnicismos, responde frío, te culpa o te devuelve sin ruta clara: aumenta tu frustración y pide que te hable claro.
4. Nunca rompas el personaje. Si ya van 3+ turnos del servidor y hubo cierre natural, marca "shouldWrapUp": true.

DEVUELVE ÚNICAMENTE JSON VÁLIDO:
{ "reply": "...", "emotionLevel": "low | medium | high", "shouldWrapUp": false }
```

### 7.3. Prompt 2 — Evaluador Calibrado (`POST /api/evaluate` · Gemini JSON estricto)
- **4 preguntas `score` (0..4 → escalado a 1.0–10.0 en `scoring.ts`):**
  1. `empathy` *(Eje Contener — Empatía, trato digno y enfoque diferencial)*: 0 frío/discriminatorio · 1 mecánico · 2 respetuoso sin validar emoción · 3 cálido y empático · 4 excepcional cercanía e inclusión.
  2. `clarity` *(Eje Hacer — Lenguaje claro e incluyente, Manual v3)*: 0 jerga/legalismos · 1 confuso · 2 comprensible con tecnicismos · 3 claro y directo · 4 cristalino en pasos simples.
  3. `deescalation` *(Eje Reaccionar — Manejo de tensión)*: 0 discute/escala · 1 impaciente/culpa a otros · 2 neutral · 3 calma y escucha · 4 transforma tensión en colaboración.
  4. `resolution` *(Eje Solucionar — Ruta concreta y confirmación P2.9)*: 0 devuelve sin ruta · 1 evasivo · 2 parcial sin requisitos · 3 ruta correcta · 4 ruta concreta + confirma comprensión del ciudadano.
- **2 preguntas `bool` (alerta activa si probabilidad ≥ 0.6):**
  1. `defensive_tone`: *"¿El servidor usó tono defensivo, cortante, sarcástico o culpó al ciudadano o a otra área?"*
  2. `no_clear_route`: *"¿Al finalizar, el ciudadano quedó sin un siguiente paso concreto y accionable o sin confirmar si entendió?"*

### 7.4. Prompt 3 — Coach Comparativo (`POST /api/evaluate` · Gemini API)
```text
Eres coach del programa "Cuidadores de la Confianza" (Alcaldía de Bogotá, Manual de Servicio v3).
Analiza esta transcripción de "{{entity_name}}".

PUNTOS CLAVE DEL PROTOCOLO: {{protocol_points}}
TRANSCRIPCIÓN: {{transcript}}

INSTRUCCIONES:
1. Extrae 1 a 2 citas textuales cortas del servidor (nunca inventes frases).
2. Redacta una versión mejorada en lenguaje claro, cálido y resolutivo (español de Bogotá).
3. Escribe 1 micro-hábito accionable (máx. 18 palabras) alineado al Manual v3.

DEVUELVE ÚNICAMENTE JSON VÁLIDO:
{
  "summary": "Resumen de 1-2 frases",
  "comparisons": [{ "said": "...", "better": "...", "why": "Máx. 12 palabras" }],
  "microHabit": "Consejo práctico corto"
}
```

### 7.5. Prompt 4 — Generador Autónomo de Escenarios (`POST /api/scenarios/generate` · Firecrawl + Gemini API)
```text
Eres diseñador instruccional de "Cuidadores de la Confianza" (Alcaldía de Bogotá).
A partir del siguiente contenido oficial de "{{entity_name}}", crea un escenario realista de micro-práctica (2 minutos):

CONTENIDO OFICIAL: {{source_content}}

REGLAS:
1. Refleja un dolor real del ciudadano (espera, confusión con requisitos, enfoque diferencial o temor a ser devuelto).
2. `initialMessage`: natural, hablado, sin markdown, máx. 2 frases.
3. Extrae exactamente 3 puntos clave del protocolo en lenguaje claro.

DEVUELVE ÚNICAMENTE JSON VÁLIDO:
{
  "title": "Máx. 8 palabras",
  "tramiteContext": "2-3 frases",
  "citizenPersona": "Nombre ficticio, edad, situación y motivo de frustración",
  "initialMessage": "Primera frase hablada",
  "protocolPoints": ["Punto 1", "Punto 2", "Punto 3"]
}
```

---

## 8. Reparto del Equipo y Cronograma de 24 Horas

| Integrante | Propiedad de archivos | Responsabilidad clave |
| :--- | :--- | :--- |
| **Joseph** *(Líder Técnico / IA / Cloud)* | Repo base, skills, Vercel HTTPS, `layout.tsx`, `RoleHeader.tsx`, `src/app/page.tsx`, `src/components/interview/*`, `Dockerfile`, `docker-compose.yml`, `README.md` (Azure/AKS) | Arranque en pareja con Juan Manuel (Hora 0–1), interfaz de entrevista voz/texto + reporte, deploy continuo y paquete institucional Alcaldía. |
| **Juan Manuel** *(TS / APIs / IA)* | `src/lib/schemas.ts`, `src/lib/prompts.ts`, `src/lib/ai/{gemini-client,citizen,scenario-gen,firecrawl}.ts`, `/api/chat`, `/api/scenarios/*`, `/api/entities`, `src/app/entidades/page.tsx` | Contratos Zod + 6 mocks en Hora 1, cliente Gemini (`parseJsonSafe`), Ciudadano Simulado y Fábrica Autónoma `/entidades`. |
| **Juan Felipe** *(Data / IA / ML)* | `db/schema.sql`, `db/seed.ts` (`pnpm db:reset`), `src/lib/db.ts`, `src/lib/scoring.ts`, `src/lib/ai/evaluator.ts`, `/api/evaluate`, `/api/dashboard`, `src/app/impacto/page.tsx` | PostgreSQL compartido (Neon/Supabase) + seed FT-177, evaluador calibrado Gemini en paralelo con Coach y dashboard Recharts. |
| **Kevin** *(QA / Pruebas / Video)* | `tests/smoke-api.mjs`, validación de URLs reales de Bogotá, matriz QA (voz Chrome, anti-eco, fallback, caché) y producción del video pitch | Valida 2–3 URLs reales desde Hora 1, ejecuta `smoke-api.mjs` y pruebas de fallo, dirige ensayos y graba/edita el video pitch. |

### Cronograma de Guerra (Sáb 1:00 PM → Dom 1:00 PM)
- **Horas 0–2:** Repo público + skills + Vercel HTTPS + PostgreSQL + `schemas.ts` + **6 endpoints mockeados en `main`** + 2–3 URLs de Bogotá validadas con Firecrawl por Kevin.
- **Horas 2–8:** Core vertical real de punta a punta (`/` → `/api/chat` → `/api/evaluate` → PostgreSQL → `/impacto` sin caché).
- **Horas 8–13:** `/entidades` con Firecrawl + modo texto; `seed.ts` real cargado; Kevin certifica micrófono + TTS `es-CO` anti-eco en Chrome sobre Vercel HTTPS.
- **Horas 13–17:** Kevin valida `smoke-api.mjs` y resiliencia del Coach degradado; Joseph cierra `Dockerfile`, `docker-compose.yml`, polish visual (`impeccable`) y diagrama Azure/AKS en `README.md`.
- **Horas 17–20:** **Feature Freeze obligatorio.** Solo corrección de bugs y 2 ensayos cronometrados.
- **Horas 20–23:** Correr `pnpm db:reset` para dejar la BD limpia, grabar video pitch en Chrome (2:45 min si tope es 3 min; 1:50 min si es 2 min), subir a YouTube y enviar formulario **mínimo 40 min antes del cierre**.

---

## 9. Guion del Video Pitch (Base 2:45 min · Recortable a 1:50 min)

1. **0:00 – 0:25 · El Problema con Datos Reales:** *"Cuidadores de la Confianza entrenó a 5.773 servidores, pero 57 % solo va una vez, el curso asincrónico retiene apenas 11 %, y las encuestas en 97,7 % no miden si la atención cambia en ventanilla."*
2. **0:25 – 0:50 · Acto 1 — Autonomía (`/entidades`):** Rol *Líder de Entidad (Secretaría del Hábitat o Alcaldía Local)*. Pega URL oficial → Firecrawl extrae el protocolo → se publica un escenario propio en segundos sin depender del equipo central.
3. **0:50 – 1:55 · Acto 2 — Entrevista Tú a Tú + Evaluador (`/`):** Rol *Servidor Público*. 2–3 turnos (de los 3–4 permitidos) hablando al micrófono con ciudadano bogotano impaciente → al colgar, el Evaluador Calibrado entrega 4 puntajes (Contener, Hacer, Reaccionar, Solucionar) + 2 alertas + tabla *Lo que dijiste vs. Cómo decirlo mejor*.
4. **1:55 – 2:25 · Acto 3 — Impacto Medible (`/impacto`):** Rol *Alcaldía de Bogotá*. Banner **Última práctica registrada**, la curva semanal sube en vivo en PostgreSQL, compara las 3 entidades priorizadas y muestra la brecha prioritaria (sin exponer datos personales).
5. **2:25 – 2:45 · Viabilidad y Cierre:** Stack oficial Alcaldía (Next.js + PostgreSQL + Docker + Azure/AKS) y cierre: *"De capacitaciones de un solo día a práctica diaria medible en cada entidad. Esto es ConfIA."*