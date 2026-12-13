# Matriz de QA manual — demo ConfIA

**Dueño:** Kevin (@KevinSRDev)

**Issue:** #13

**Rama:** `feat/kevin-13-qa`

**Documento:** `docs/QA-MATRIZ.md`

**Base documental:** [`AGENTS.md`](../AGENTS.md) §4 (invariantes técnicas), [`docs/CONTEXTO-MAESTRO.md`](CONTEXTO-MAESTRO.md) §3, §6 y §7 (necesidades N1–N13 y criterios de aceptación), [`docs/plan-maestro.md`](plan-maestro.md) §8 (cronograma) y §9 (guion del video pitch), [`docs/AUTH.md`](AUTH.md) (login por rol, cuentas demo y privacidad) e issue #13 (`gh issue view 13`).

---

## 1. Objetivo y alcance

### 1.1 Qué certifica esta matriz

Certificar, antes del **Feature Freeze (hora 17)**, que la demo se sostiene de punta a punta en Chrome sobre HTTPS:

- Voz `es-CO` con permiso de micrófono y **anti-eco** de `speechSynthesis`.
- **Resiliencia** de `POST /api/evaluate` con `Promise.allSettled` (el Coach puede fallar o tardar sin perder los 4 puntajes).
- **Modo texto** en `/entidades` como respaldo del scraping.
- **Lecturas sin caché** en `/impacto`, incluido el botón de actualización manual.
- **Login por rol** y cierre de sesión (3 accesos demo, cookie `HttpOnly`, sin selector libre de rol).
- **Privacidad**: sin PII en alias/logs, umbral de 5 participantes, cookie anónima `confia_pid`.
- **Cabina y reporte**: máximo 4 turnos del servidor, *Finalizar y Evaluar*, reporte con los 4 ejes y alerta `>= 0.6`.

Cada fila de la matriz cita el **archivo:línea real** donde vive el comportamiento. Los criterios de aceptación salen de `docs/CONTEXTO-MAESTRO.md`; aquí no se agregan métricas ni estándares nuevos.

El criterio de cierre de la issue #13 es: `BASE_URL=<deploy-url> pnpm test:smoke` al 100 %, cero bugs P0 abiertos y PR con CI verde.

### 1.2 Qué queda fuera de esta matriz

- **Carga, estrés y penetración**: no hay pruebas de rendimiento ni auditoría de seguridad ofensiva.
- **Accesibilidad formal**: no hay auditoría con lector de pantalla ni contraste medido con herramienta; sólo se verifica navegación por teclado y foco (N9).
- **Navegadores distintos de Chrome o Edge de escritorio**, y móviles. En Firefox o Safari el dictado puede no existir; esta matriz no los certifica.
- **N8 (stack y despliegue)**: `pnpm build`, Docker y Azure/AKS se validan en CI y README, no aquí. La sección 3 sí certifica el contrato HTTP de las APIs.
- **N12 (multicanal) y N13 (enlace compartible)**: son piloto prioritario; sólo se roza N13 con el enlace `?scenario=` (T-03).
- **Contenido de los 7 escenarios semilla** y cobertura de las brechas de N5: la matriz certifica que el reporte evalúa P2.9 y enfoque diferencial, no que el set de escenarios esté completo.
- **Validez del instrumento**: correlación con el desempeño real en ventanilla y certificación oficial (N11). ConfIA no certifica.
- **Funcionamiento del scraping con cualquier URL oficial**: la matriz prueba el camino de respaldo por texto y el aviso cuando una URL no se puede leer, no el universo de URLs de Bogotá.

---

## 2. Entornos y precondiciones

### 2.1 Local con PostgreSQL embebido

PostgreSQL local sin Docker, con `embedded-postgres` y datos persistentes en `.dev-db/` (ignorado por git, `.gitignore:12`).

```bash
# Terminal 1: clúster embebido en localhost:5432
pnpm install
pnpm db:dev

# Terminal 2: esquema, semilla y cuentas demo
pnpm db:reset
pnpm db:demo-users
pnpm dev                      # http://localhost:3000
```

| Paso | Comando | Qué hace |
|---|---|---|
| 1 | `pnpm install` | Instala dependencias. |
| 2 | `pnpm db:dev` | Arranca el clúster embebido en `.dev-db/` y crea la base `confia` (`scripts/dev-db.ts`). Exige `POSTGRES_PASSWORD`. |
| 3 | `pnpm db:reset` | Aplica `db/schema.sql`, limpia `practice_sessions` y `scenarios` y resiembra 3 entidades y 7 escenarios (`db/seed.ts:38-77`). No borra `users`, así que las cuentas demo sobreviven. |
| 4 | `pnpm db:demo-users` | Siembra una cuenta por rol y reescribe su contraseña; exige `JWT_SECRET`, `AUTH_PEPPER` y `DEMO_USER_PASSWORD`. |
| 5 | `pnpm dev` | Servidor de desarrollo en `http://localhost:3000`. |

Precondiciones en `.env.local` (plantilla en [`.env.example`](../.env.example)):

| Variable | Línea de referencia | Valor para la matriz |
|---|---|---|
| `DATABASE_URL` | `.env.example:2` | `postgresql://confia:<POSTGRES_PASSWORD>@localhost:5432/confia` |
| `POSTGRES_PASSWORD` | `.env.example:5` | La misma que use `pnpm db:dev` (`DEV_DB_PORT`, `DEV_DB_USER`, `DEV_DB_NAME` en `.env.example:9-11`). |
| `JWT_SECRET` | `.env.example:28` | 32 caracteres o más (`openssl rand -hex 32`). |
| `AUTH_PEPPER` | `.env.example:29` | 32 caracteres o más, distinto de `JWT_SECRET`. |
| `DEMO_USER_PASSWORD` | `.env.example:33` | 8 caracteres o más; nunca se commitea. |
| `DEMO_ACCOUNTS` | `.env.example:37` | `1` para mostrar los 3 accesos de 1 clic. |
| `NEXT_PUBLIC_APP_ENV` | `.env.example:22` | `development` en local; `demo` en Vercel para la hackatón. |

Notas verificadas en código y documentación:

- Si faltan `JWT_SECRET` o `AUTH_PEPPER` (o miden menos de 32), el login queda apagado: `POST /api/auth/login` responde 503 y las vistas privadas quedan abiertas, como antes de #52 (`docs/AUTH.md:13`, `63-65`). No es el entorno de esta matriz.
- Si se recreó el clúster desde cero, hay que repetir `pnpm db:demo-users`; `db:reset` por sí solo no siembra usuarios.
- Los datos de la demo viven en `.dev-db/` y las capturas en `artifacts/`; ambas rutas están ignoradas por git (`.gitignore:12` y `.gitignore:15`).

### 2.2 Vercel sobre HTTPS

El micrófono de Chrome exige contexto seguro; por eso la certificación de voz se hace sobre el deploy HTTPS, no sobre `http://<ip>`.

1. Deploy del repositorio en Vercel con build `pnpm build` (`README.md:105-125`).
2. Variables de entorno del deploy: `DATABASE_URL` hosteada (Neon, Supabase o Azure PostgreSQL), `GEMINI_API_KEY`, `FIRECRAWL_API_KEY`, `JWT_SECRET`, `AUTH_PEPPER` y `DEMO_USER_PASSWORD`.
3. Para el jurado: `DEMO_ACCOUNTS=1` y `NEXT_PUBLIC_APP_ENV=demo`. **Ojo:** `README.md:125` indica `NEXT_PUBLIC_APP_ENV=production`, que deshabilita los 3 botones demo; ver **H-01**.
4. Verificación del deploy:

```bash
BASE_URL=https://<deploy>.vercel.app pnpm test:smoke
BASE_URL=https://<deploy>.vercel.app SMOKE_PASSWORD=<DEMO_USER_PASSWORD> pnpm test:smoke
```

La primera corrida es la completa cuando el deploy tiene `DEMO_ACCOUNTS=1`: el script entra por `POST /api/auth/demo-login` con rol `entity_lead` (publica) y `admin` (lee el tablero), sin exponer ninguna contraseña. La segunda ruta (`SMOKE_PASSWORD`) queda para entornos sin acceso demo.

En PowerShell:

```powershell
$env:BASE_URL = "https://<deploy>.vercel.app"
pnpm test:smoke
```

Las cuentas del deploy se aprovisionan en la base hosteada (`pnpm db:schema`, `pnpm db:seed`, `pnpm db:demo-users` o `pnpm users:provision`, según `README.md:127-152`). El micrófono también funciona en `http://localhost:3000`, pero sólo ahí; esta matriz no certifica voz sobre HTTP remoto.

### 2.3 Cuentas demo por rol

Una cuenta por rol, con documentos ficticios y sin PII (`docs/AUTH.md:67-79`). La contraseña sale de `DEMO_USER_PASSWORD`; **nunca** está escrita en el repositorio.

| Rol | Documento | Vista de aterrizaje | Alias demo |
|---|---|---|---|
| `server` | `10203040` | `/` | Camila Rojas · Red CADE |
| `entity_lead` | `99887766` | `/entidades` | Andrés Molina · Hábitat |
| `admin` | `77665544` | `/impacto` | Dirección de Servicio a la Ciudadanía |

Los alias y documentos fijos viven en `src/lib/auth/demo-accounts.ts:17-45`; la matriz de acceso y el aterrizaje por rol, en `src/lib/auth/roles.ts:13-32`.

### 2.4 Convenciones de esta matriz

- **Estado** toma uno de dos valores:
  - `Verificado en código`: el criterio depende de una rama o valor determinista que ya se confirmó leyendo el archivo:línea citado. No sustituye la corrida manual cuando hay percepción (audio, color, texto dictado).
  - `Requiere ejecución manual`: el criterio sólo se certifica operando Chrome sobre el entorno descrito.
- **Fecha** es la fecha de la última ejecución manual (`AAAA-MM-DD`); `—` mientras no se haya ejecutado. Las filas no se marcan como aprobadas por lectura de código.
- **Evidencia** usa la convención `artifacts/qa/<ID>-<slug>.<ext>` (`.png`, `.mp4`, `.har`, `.txt`). La carpeta `artifacts/` está ignorada por git (`.gitignore:15`): las capturas se adjuntan al PR o a la issue, no se commitean.
- Los `archivo:línea` corresponden a esta rama; si el código cambia, la referencia se actualiza con la fila.

---

## 3. Cobertura automatizada (`tests/smoke-api.mjs`)

La suite corre contra un servidor vivo por HTTP, sin navegador, y termina con código de salida 0 cuando todo pasa. Imprime una línea `[OK]` por check y termina con `Todos los smoke tests de ConfIA pasaron correctamente.`

```bash
# Servidor local
BASE_URL=http://127.0.0.1:3000 pnpm test:smoke

# Deploy HTTPS: completo con DEMO_ACCOUNTS=1 (demo-login), sin contraseñas
BASE_URL=https://<deploy> pnpm test:smoke

# Alternativa en entornos sin acceso demo
BASE_URL=https://<deploy> SMOKE_PASSWORD=<DEMO_USER_PASSWORD> pnpm test:smoke
```

Variables: `BASE_URL` (por defecto `http://localhost:3000`) y `SMOKE_DOCUMENT` (documento; por defecto `99887766`, el rol `entity_lead`). La sesión se obtiene, en este orden, con `SMOKE_PASSWORD` o con `POST /api/auth/demo-login` (rol `entity_lead` para publicar y `admin` para el tablero) cuando `DEMO_ACCOUNTS=1`. Sin sesión posible, las rutas de escritura no se ejercitan: la suite verifica que respondan 401/403 e imprime `[SKIP]` donde no hay nada que comprobar. Si el login está apagado (probe 503), las rutas de escritura se prueban abiertas, como en el modo demo anónimo.

| # | Check | Comando | Qué demuestra |
|---|---|---|---|
| 1 | Login opcional | `BASE_URL=... pnpm test:smoke` | La sesión se obtiene con `SMOKE_PASSWORD` o, si el deploy tiene `DEMO_ACCOUNTS=1`, con `POST /api/auth/demo-login` (roles `entity_lead` y `admin`), y sirve para las rutas de escritura y el tablero. Sin contraseña ni acceso demo, esta línea no se imprime. |
| 2 | Catálogo | `BASE_URL=... pnpm test:smoke` | `GET /api/entities` responde 200, trae al menos 3 entidades priorizadas y 6 escenarios semilla, existe un escenario asociado a la primera entidad y la respuesta llega con `Cache-Control: no-store`. |
| 3 | Turno del ciudadano | `BASE_URL=... pnpm test:smoke` | `POST /api/chat` respeta el contrato: `reply` no vacío, `emotionLevel` en `low`/`medium`/`high` y `shouldWrapUp` booleano. |
| 4 | Evaluación | `BASE_URL=... pnpm test:smoke` | `POST /api/evaluate` responde 200 con los 4 puntajes en 1..10, `defensiveToneProb` en 0..1, `feedback.comparisons` como arreglo y la cookie anónima `confia_pid` con `HttpOnly`. |
| 5 | Frescura del tablero | `BASE_URL=... pnpm test:smoke` | Justo después de evaluar, `GET /api/dashboard` responde 200 con `no-store` y `latestPractice.sessionId` igual al `sessionId` recién evaluado, `overallScore` en 1..10 y `createdAt` válido y no anterior al inicio de la sesión (tolerancia de 5 s entre Node y PostgreSQL, `CLOCK_SKEW_TOLERANCE_MS`). Si la evaluación se guardó en memoria (`persistedIn=mock`), el tablero lee PostgreSQL y la suite imprime `[SKIP]`. |
| 6 | Guard de PII en el alias | `BASE_URL=... pnpm test:smoke` | Cuatro alias con correo o documento (incluidas las formas `1.020.304.050` y `1 020 304 050`) responden 400. |
| 7 | Generación de escenario | `BASE_URL=... pnpm test:smoke` | `POST /api/scenarios/generate` responde 200 con exactamente 3 puntos de protocolo cuando hay permiso de escritura; sin permiso, 401/403. |
| 8 | Publicación y catálogo | `BASE_URL=... pnpm test:smoke` | `POST /api/scenarios` responde 201 y el `scenario.id` recién creado aparece en `GET /api/entities` con el mismo título y entidad, sin caché. La comprobación es por `id`, no por conteo, para que la suite sea idempotente entre corridas. Sin permiso, 401/403 y `[SKIP]`. |
| 9 | Invariantes del tablero | `BASE_URL=... pnpm test:smoke` | `GET /api/dashboard` trae `latestPractice`, 4 semanas en `weeklyEvolution`, al menos 3 entidades en `entityComparison`, `kpis.participants` y `kpis.repeatRatePercent` numéricos, y la distribución no supera el total de participantes. |

Cobertura automatizada complementaria (no es `smoke-api.mjs`, pero sostiene los mismos criterios):

| Suite | Comando | Qué aporta a esta matriz |
|---|---|---|
| Pruebas de IA | `pnpm test:ai` | Incluye el caso determinista de **Coach caído**: `POST /api/evaluate` responde 200, conserva los 4 puntajes de Gemini y marca `feedback.degraded = true` (`src/lib/ai/evaluator.test.ts:403-443`). Cubre R-01 sin depender de red. |
| Pruebas de autenticación | `pnpm test:auth` | Hashing, JWT y matriz de acceso por rol (`docs/AUTH.md:165-173`). |
| E2E por rol | `pnpm test:e2e` | Recorre los 3 roles, redirecciones, 401/403 de escritura, práctica completa con reporte, progreso y logout; guarda capturas en `artifacts/e2e/` (`docs/AUTH.md:180-184`). Requiere PostgreSQL y Microsoft Edge. |
| Navegador sin micrófono | `node tests/qa-demo-matrix.mjs` | Recorre `/login`, `/entidades` (borrador por texto, sin publicar), `/impacto` y la cabina a 1440×900 en modo solo lectura. Valida L-01, H-01, L-03, T-01, C-01, H-02, P-04, B-01 y un guard de no escritura, y guarda capturas + `resumen.json` en `artifacts/qa/`. Acepta `BASE_URL` y `QA_HEADLESS=false`. |
| Micrófono sintético | `node tests/qa-mic-checklist.mjs` | Ejecuta V-01…V-10 y B-02…B-09 con Edge y `--use-file-for-fake-audio-capture`, instrumentando `speechSynthesis`, `SpeechRecognition` y `/api/voice/tts`. Resultado: **14/15 PASA, 0 FALLA**; V-01 quedó no verificable con audio sintético y se certificó en vivo con voz humana (misma jornada). Capturas y `resultados.json` en `artifacts/qa/mic/`. |
| CI | GitHub Actions | `pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm test:ai` y `pnpm build` (`.github/workflows/ci.yml:32-44`). |

La suite HTTP **no** cubre voz, anti-eco ni permisos de micrófono; el recorrido de navegador cubre L-01, H-01, L-03, T-01, C-01, H-02, P-04 y B-01, pero **no** envía turnos, no evalúa y no publica (escribirían en la base). Lo que sigue es la sección 4 y la pasada manual con micrófono de `docs/CHECKLIST-MICROFONO.md`.

**Efecto secundario:** cada corrida autenticada (demo-login o `SMOKE_PASSWORD`) escribe en la base: una sesión evaluada (pasa a ser `latestPractice` del tablero) y un escenario nuevo ("Escenario de humo" o el título del borrador) que queda en el selector de la cabina. Contra el deploy de la demo eso altera lo que ve el jurado. Correr el smoke contra una base de staging, o ejecutar `pnpm db:reset` y `pnpm db:demo-users` después de la corrida de aceptación.

---

## 4. Matriz manual

**Leyenda de Estado:** `Verificado en código` (comportamiento determinista confirmado en el archivo:línea) y `Requiere ejecución manual` (necesita Chrome o percepción humana). La columna Estado incluye el archivo:línea; la Fecha queda en `—` hasta la corrida.

### 4.1 Voz `es-CO` y anti-eco en Chrome

| ID | Criterio (necesidad/criterio de aceptación) | Pasos | Resultado esperado | Evidencia | Estado | Fecha |
|---|---|---|---|---|---|---|
| V-01 | N9 · Dictado por voz disponible con permiso de micrófono (issue #13) | Chrome de escritorio en HTTPS → `/` → pulsar *Hablar* → permitir micrófono → dictar una frase en español → *Detener escucha* | Chrome pide permiso una sola vez; el orbe indica escucha y el texto dictado queda en el campo editable, donde se puede corregir antes de *Enviar* | `artifacts/qa/V-01-permiso-mic.png`, `V-01-dictado.txt` | `Requiere ejecución manual`<br>`src/components/interview/useVoiceBooth.ts:254-373`; `InterviewBooth.tsx:683-718`, `847-897` | — |
| V-02 | N9 · El reconocimiento declara `es-CO` | Revisar la configuración del reconocimiento y confirmar que el dictado sale en español | `recognition.lang = "es-CO"`, resultados intermedios activos y modo no continuo | Lectura de código | `Verificado en código`<br>`useVoiceBooth.ts:324-327` (cambio: hoy `recognition.continuous = true`, ya no es no continuo) | — |
| V-03 | N9 · Voz del ciudadano en español y `onvoiceschanged` | Abrir `/` con *Voz activa* y oír el primer turno; recargar y repetir | El ciudadano habla en español; las voces se cargan al evento `onvoiceschanged` y se elige `es-CO` o, en su defecto, la primera voz `es` | Lectura de código; se confirma en V-01 | `Verificado en código`<br>`useVoiceBooth.ts:421-427`, `386-394` | — |
| V-04 | AGENTS §4.7 · Cancelar TTS al pulsar *Hablar* | Con el ciudadano hablando, pulsar *Hablar* | La locución se corta antes de abrir el micrófono y no se transcribe la voz del ciudadano | `artifacts/qa/V-04-anti-eco-hablar.mp4` | `Verificado en código`<br>`useVoiceBooth.ts:164-169`, `261` | — |
| V-05 | AGENTS §4.7 · Cancelar TTS al enviar turno | Escribir y enviar mientras suena el ciudadano | La locución se cancela y el turno se envía | Lectura de código | `Requiere ejecución manual`<br>`InterviewBooth.tsx:367-371`: **hoy no se cumple**, el envío no cancela la locución (H-07) | — |
| V-06 | AGENTS §4.7 · Cancelar TTS antes de cada locución | Provocar dos respuestas del ciudadano seguidas | Se detiene la locución previa antes de hablar la nueva; nunca se solapan | Lectura de código | `Verificado en código`<br>`useVoiceBooth.ts:386`, `409` | — |
| V-07 | AGENTS §4.7 · Cancelar TTS al cambiar de vista | Con el ciudadano hablando, navegar por el header a otra vista permitida y volver; repetir con el botón atrás | No queda audio tras el cambio de vista (links del header) ni al desmontar la cabina | `artifacts/qa/V-07-cambio-vista.txt` | `Verificado en código`<br>`src/components/RoleHeader.tsx:44-48`, `55`, `88`, `118`; `useVoiceBooth.ts:429-442` | — |
| V-08 | N9 · Reanudar escucha sólo después del TTS (350 ms) | Activar *Modo conversacional* → responder por voz → esperar la respuesta hablada | Tras terminar la locución, el micrófono se abre con retardo y no captura el eco del ciudadano | `artifacts/qa/V-08-conversacional.mp4` | `Requiere ejecución manual`<br>`useVoiceBooth.ts:375-412`: el criterio **ya no aplica**, #96 retiró el modo conversacional y la reanudación a 350 ms | — |
| V-09 | N9 · Permiso denegado o sin HTTPS | Bloquear el micrófono desde el candado de Chrome y pulsar *Hablar*; repetir en un origen HTTP remoto | El dictado no inicia, aparece un aviso y el flujo por teclado sigue operativo. Hoy el aviso es genérico y no distingue permiso de origen inseguro (H-04) | `artifacts/qa/V-09-permiso-denegado.png` | `Requiere ejecución manual`<br>`useVoiceBooth.ts:341-352`; `InterviewBooth.tsx:829-833`, `881-897` (cambio: el aviso ya distingue permiso denegado) | — |
| V-10 | N9 · Flujo completo sin micrófono | Con el micrófono bloqueado o en un navegador sin reconocimiento, completar 3 turnos por teclado | El botón de voz queda deshabilitado, el aviso lo explica y la práctica se completa por teclado | `artifacts/qa/V-10-sin-microfono.png` | `Requiere ejecución manual`<br>`useVoiceBooth.ts:414-419`; `InterviewBooth.tsx:852-857` (cambio: hay dictado con transcripción en servidor, así que el botón sólo se deshabilita sin micrófono ni reconocimiento) | — |

### 4.2 Resiliencia de `POST /api/evaluate`

| ID | Criterio (necesidad/criterio de aceptación) | Pasos | Resultado esperado | Evidencia | Estado | Fecha |
|---|---|---|---|---|---|---|
| R-01 | N10 · Coach caído: se conservan los 4 puntajes y el guardado | `pnpm test:ai` (o dejar correr el CI) | La prueba del coach fallido responde 200 con los 4 puntajes del evaluador y `feedback.degraded = true`; no se pierde la sesión. Es el caso determinista de `Promise.allSettled` | Salida de `pnpm test:ai` en `artifacts/qa/R-01-test-ai.txt` | `Verificado en código` (automatizado)<br>`src/lib/ai/evaluator.test.ts:403-443`; `src/app/api/evaluate/route.ts:133-149` | — |
| R-02 | N10 · Proveedor de IA lento: la evaluación no se pierde | En local con `GEMINI_API_KEY` válida, añadir una regla de firewall que descarte el tráfico (DROP, no rechazar) hacia `generativelanguage.googleapis.com` y evaluar; medir el tiempo hasta el reporte. El caso aislado de Coach caído no se puede inducir desde fuera: lo cubre R-01 | El reporte llega con los 4 puntajes (motor simulado si el evaluador también cae) y la sesión se guarda; registrar si el request se acerca a los 30 s (H-03) | `artifacts/qa/R-02-proveedor-lento.har` + captura de tiempos | `Requiere ejecución manual`<br>`route.ts:133-149`, `33`; `src/lib/ai/gemini-client.ts:3`, `245-264`; `src/components/interview/EvaluationReport.tsx:103-108` | — |
| R-03 | N10 · Degradación limpia sin API keys | En local, arrancar el servidor sin `GEMINI_API_KEY` ni `FIRECRAWL_API_KEY` → completar una evaluación → generar un escenario desde texto | Responde 200 con motor *Simulado (sin IA)* y el borrador sale con `Origen: mock`; nada bloquea la demo y el reporte conserva los 4 puntajes | `artifacts/qa/R-03-sin-keys.png` | `Requiere ejecución manual`<br>`route.ts:102-113`, `260`; `EvaluationReport.tsx:62-67`; `src/lib/ai/firecrawl.ts:43-45` | — |
| R-04 | N6/N10 · La sesión evaluada se ve de inmediato | Evaluar en `/` y, en otra pestaña con rol `admin`, abrir `/impacto` (o `GET /api/dashboard`) | La sesión recién evaluada es `latestPractice`; el tablero no sirve caché | `artifacts/qa/R-04-frescura.png` + HAR | `Requiere ejecución manual`<br>`route.ts:228-243`; `src/app/api/dashboard/route.ts:8`, `29`; `src/app/impacto/page.tsx:69-83` | — |

### 4.3 Modo texto en `/entidades` como respaldo del scraping

| ID | Criterio (necesidad/criterio de aceptación) | Pasos | Resultado esperado | Evidencia | Estado | Fecha |
|---|---|---|---|---|---|---|
| T-01 | N4 · Generar escenario desde texto | Login `entity_lead` → `/entidades` → *Texto de protocolo* → pegar un protocolo de 30 caracteres o más → *Generar borrador* | Borrador editable con exactamente 3 puntos de protocolo, listo para publicar. Con `GEMINI_API_KEY` el badge es *Origen: text*; sin ella, el borrador es simulado (*Origen: mock*) y se declara | `artifacts/qa/T-01-texto.png` | `Requiere ejecución manual`<br>`src/app/entidades/page.tsx:301-345`, `151-187`; `src/app/api/scenarios/generate/route.ts:54-72` | — |
| T-02 | N4 · Respaldo cuando la URL no se puede leer | Elegir *URL oficial* → `https://example.invalid/protocolo` → *Generar borrador* | Borrador simulado (`Origen: mock`) y alerta *No pudimos leer la URL oficial* que indica cambiar a *Texto de protocolo* antes de publicar | `artifacts/qa/T-02-url-ilegible.png` | `Requiere ejecución manual`<br>`entidades/page.tsx:177-179`, `478-483`; `generate/route.ts:58-80` | — |
| T-03 | N4/N13 · Publicar y abrir en la cabina | Ajustar título, contexto y puntos → *Publicar escenario* → abrir *Abrir en la Cabina de Práctica* | Alerta de escenario publicado (PostgreSQL o sólo memoria, declarado) y la cabina abre con `?scenario=<id>` ya seleccionado | `artifacts/qa/T-03-publicado.png` | `Requiere ejecución manual`<br>`entidades/page.tsx:189-228`, `354-377`; `InterviewBooth.tsx:241-261` | — |
| T-04 | N4 · Recorte a 7.000 caracteres | Pegar un protocolo de más de 7.000 caracteres en modo texto o revisar el recorte | El contenido se recorta a 7.000 caracteres y el borrador se genera igual | Lectura de código | `Verificado en código`<br>`src/lib/ai/firecrawl.ts:1`, `10-16`; `generate/route.ts:66` | — |
| T-05 | N4 · El escenario publicado aparece en el catálogo | Tras publicar, recargar `/` y buscarlo en el selector de escenarios | El escenario aparece y se puede seleccionar; lo certifica también el smoke (check 8) | `artifacts/qa/T-05-catalogo.png` | `Requiere ejecución manual`<br>`src/app/api/entities/route.ts:5`, `11-13` | — |

### 4.4 Actualización sin caché en `/impacto`

| ID | Criterio (necesidad/criterio de aceptación) | Pasos | Resultado esperado | Evidencia | Estado | Fecha |
|---|---|---|---|---|---|---|
| C-01 | N6 · Botón de actualización manual | Abrir `/impacto` como `admin` → pulsar el botón superior derecho | Vuelve a pedir `/api/dashboard` sin caché, muestra estado de carga y actualiza la marca *Actualizado <fecha>* | `artifacts/qa/C-01-actualizar.png` | `Requiere ejecución manual`<br>`src/app/impacto/page.tsx:182-198`, `69-83` | — |
| C-02 | N6 · Lecturas sin caché | DevTools → Network → revisar `Cache-Control` de `/api/dashboard` y `/api/entities` | Ambas respuestas traen `no-store` y el cliente no reutiliza respuestas | Lectura de código + smoke (checks 2, 5 y 8) | `Verificado en código`<br>`src/app/api/dashboard/route.ts:8`, `29`; `src/app/api/entities/route.ts:5`, `11-13`; `impacto/page.tsx:72` | — |
| C-03 | N6 · El tablero refleja una práctica nueva | Evaluar una práctica en otra pestaña (rol `server`) → `/impacto` → actualizar | El banner *Última práctica registrada* muestra la entidad y el escenario de la sesión nueva. Con 5 participantes o más se ven también el alias, el puntaje, los KPIs y la serie; con menos, esos detalles se ocultan por privacidad (P-04) | `artifacts/qa/C-03-tablero-fresco.png` | `Requiere ejecución manual`<br>`impacto/page.tsx:348-394`; `R-04` | — |
| C-04 | Issue #13 · Botón *Actualizar sin caché* | Verificar el botón superior derecho del tablero y su etiqueta | Existe un botón que fuerza la relectura sin caché; su etiqueta actual es *Actualizar datos*, no *Actualizar sin caché* (H-02) | `artifacts/qa/C-04-boton.png` | `Requiere ejecución manual`<br>`impacto/page.tsx:182-193` | — |

### 4.5 Login por rol y cierre de sesión

| ID | Criterio (necesidad/criterio de aceptación) | Pasos | Resultado esperado | Evidencia | Estado | Fecha |
|---|---|---|---|---|---|---|
| L-01 | N1/N7 · Tres accesos demo de 1 clic | `/login` → pulsar cada uno de los 3 botones | Cada botón inicia sesión real (cookie `HttpOnly`) y aterriza en `/`, `/entidades` y `/impacto`; no pide contraseña ni la envía al navegador | `artifacts/qa/L-01-demo.png` | `Requiere ejecución manual`<br>`src/app/login/page.tsx:301-360`, `139-150`; `src/lib/auth/demo-accounts.ts:17-45`; `src/app/api/auth/demo-login/route.ts:24-29`, `69-79` | — |
| L-02 | N7/N13 · Sin selector libre de rol | Inspeccionar el formulario y probar `POST /api/auth/demo-login` con `{"role":"superadmin"}` | No hay control de rol en la UI; el endpoint sólo acepta los 3 roles fijos y responde 400 con cualquier otro valor | `artifacts/qa/L-02-rol-invalido.txt` | `Requiere ejecución manual`<br>`login/page.tsx:211-298`; `demo-login/route.ts:54-67`; `src/lib/auth/roles.ts:79-81` | — |
| L-03 | N1 · Redirección por rol y bloqueo de vistas | Con cada rol, intentar abrir las otras dos vistas | Sólo su vista carga; las demás redirigen a su vista de inicio, y sin sesión a `/login?next=…` | `artifacts/qa/L-03-redireccion.png` | `Requiere ejecución manual`<br>`src/middleware.ts:33-54`; `roles.ts:13-17`, `27-32` | — |
| L-04 | N7 · Cookie de sesión `HttpOnly` | DevTools → Application → Cookies, tras iniciar sesión | `confia_session` es `HttpOnly`, `SameSite=Lax`, `Secure` en HTTPS y dura 8 horas; no es legible desde JavaScript | `artifacts/qa/L-04-cookie.png` | `Verificado en código`<br>`src/lib/auth/session.ts:13-18`, `72-76`; `src/lib/auth/jwt.ts:5` | — |
| L-05 | N7 · Cerrar sesión | Pulsar *Cerrar sesión* en el header | La cookie se limpia, redirige a `/` y el header muestra *Iniciar sesión* | `artifacts/qa/L-05-logout.png` | `Requiere ejecución manual`<br>`src/components/auth/SessionControls.tsx:25-33`, `90-98`; `src/app/api/auth/logout/route.ts:6-9` | — |
| L-06 | N7 · Vistas privadas sin sesión | En una ventana de incógnito, abrir `/entidades` y `/impacto` | Redirige a `/login?next=…`; tras login con el rol correcto se respeta `next` sólo si el rol puede verlo | `artifacts/qa/L-06-sin-sesion.png` | `Requiere ejecución manual`<br>`src/middleware.ts:46-49`; `roles.ts:87-98` | — |

### 4.6 Privacidad

| ID | Criterio (necesidad/criterio de aceptación) | Pasos | Resultado esperado | Evidencia | Estado | Fecha |
|---|---|---|---|---|---|---|
| P-01 | N7 · Alias sin PII | En la cabina, usar el alias `Camila 1.020.304.050` y evaluar; repetir con un correo | `400` con el mensaje *Usa un alias demo…*, mostrado en la cabina; la sesión no se guarda | `artifacts/qa/P-01-pii-alias.png` | `Requiere ejecución manual`<br>`src/lib/schemas.ts:112-125`; `InterviewBooth.tsx:435-448` | — |
| P-02 | N7 · Sin PII en el esquema | Consultar las columnas: `SELECT table_name, column_name FROM information_schema.columns WHERE table_name IN ('users','practice_sessions');` | `users` sólo guarda `document_hash`; no hay columnas de documento, correo ni teléfono en claro en ninguna tabla | `artifacts/qa/P-02-esquema.txt` | `Verificado en código`<br>`db/schema.sql:32-37`, `66-69` | — |
| P-03 | N7 · Sin PII en los logs | Evaluar y revisar los logs del servidor | Las llamadas de `console.error` del endpoint no interpolan alias, transcripción ni documento; sólo mensajes técnicos y el error de la dependencia | Lectura de código | `Verificado en código`<br>`src/app/api/evaluate/route.ts:107`, `110`, `124`, `143`, `176`, `188`, `193`, `276` | — |
| P-04 | N7 · Umbral de 5 participantes | Con `kpis.participants` menor que 5 (por ejemplo, base recién reseteada), abrir `/impacto` | KPIs, serie, brecha, comparativa y banner muestran `—` u *Oculto por privacidad…*; desde 5 participantes se muestran los agregados | `artifacts/qa/P-04-umbral.png` | `Requiere ejecución manual`<br>`src/lib/baseline-2026.ts:58`, `80-90`; `impacto/page.tsx:116-118`, `231-288`, `348-394`, `423-467` | — |
| P-05 | N7 · Sólo agregados, sin rankings | Recorrer `/impacto` completo | No hay nombres de servidores, documentos ni ranking individual; la comparativa es por entidad y el alias sólo aparece sobre el umbral | `artifacts/qa/P-05-sin-pii.png` | `Requiere ejecución manual`<br>`impacto/page.tsx:297-299`, `361-387`, `463-466`, `470-560` | — |
| P-06 | N7 · Cookie anónima `confia_pid` | DevTools → editar `confia_pid` con una cédula → evaluar de nuevo | El servidor descarta el valor que no es UUID, emite una cookie nueva y no la usa para privilegios; sigue siendo `HttpOnly` | `artifacts/qa/P-06-pid.txt` | `Requiere ejecución manual`<br>`src/lib/participant.ts:20-47`, `50-57` | — |

### 4.7 Cabina y reporte

| ID | Criterio (necesidad/criterio de aceptación) | Pasos | Resultado esperado | Evidencia | Estado | Fecha |
|---|---|---|---|---|---|---|
| B-01 | N1 · Máximo 4 turnos del servidor | Enviar 4 turnos | Tras el cuarto, el campo, el micrófono y las acciones quedan deshabilitados y el placeholder explica que hay que finalizar | `artifacts/qa/B-01-cuatro-turnos.png` | `Requiere ejecución manual`<br>`InterviewBooth.tsx:52`, `143-151`, `852-857`, `886-895` | — |
| B-02 | N1 · *Finalizar y Evaluar* disponible y destacado | Con 1 turno y con 3 turnos, mirar el botón | Se habilita desde el primer turno y pasa a destacado (amarillo) desde el tercero o cuando el ciudadano pide cerrar | `artifacts/qa/B-02-finalizar.png` | `Requiere ejecución manual`<br>`InterviewBooth.tsx:485`, `649-664` | — |
| B-03 | N3/N5 · Reporte con 4 ejes y 2 alertas | Evaluar y revisar el reporte | 4 puntajes 1.0–10.0 (Contener, Hacer, Reaccionar, Solucionar), 2 alertas con probabilidad, tabla *Lo que dijiste vs. Cómo decirlo mejor* y micro-hábito | `artifacts/qa/B-03-reporte.png` | `Requiere ejecución manual`<br>`EvaluationReport.tsx:141-215`, `217-277` | — |
| B-04 | N3 · Alerta binaria con umbral 0.6 | En local sin `GEMINI_API_KEY` (evaluador heurístico), responder "Eso no es mi problema, espere su turno" sin confirmar comprensión → evaluar | El heurístico produce `defensiveToneProb = 0.72` y `noClearRouteProb = 0.64`; ambas alertas se muestran activas (rojo) con la probabilidad visible. La activación es `>= 0.6` | `artifacts/qa/B-04-alertas.png` | `Requiere ejecución manual`<br>`src/lib/mocks.ts:470-497`; `src/lib/scoring.ts:6`, `17-19`; `route.ts:254-259`; `EvaluationReport.tsx:183-215` | — |
| B-05 | N1 · Práctica completa en 3 minutos o menos | Cronometrar desde el primer turno hasta el reporte | La práctica y la evaluación terminan en 3 minutos o menos | `artifacts/qa/B-05-tiempos.txt` | `Requiere ejecución manual`<br>`docs/CONTEXTO-MAESTRO.md:107` (criterio de aceptación de N1) | — |
| B-06 | N9 · Práctica completa por teclado | Completar sin usar el micrófono | 3 turnos, evaluación y reporte sin depender de audio | `artifacts/qa/B-06-teclado.png` | `Requiere ejecución manual`<br>`InterviewBooth.tsx:881-915` | — |
| B-07 | N11 · El reporte no certifica | Leer el pie del reporte y el copy del tablero | Dice *Resultado de práctica simulada: no certifica…* y el tablero no muestra estado de certificación | Lectura de código | `Verificado en código`<br>`EvaluationReport.tsx:279-282`; `impacto/page.tsx:167-171` | — |
| B-08 | N1 · Repetir sin fricción | Pulsar *Nueva práctica* al final del reporte | Vuelve a la cabina con el escenario actual, sin recargar la página ni cerrar sesión | `artifacts/qa/B-08-nueva-practica.png` | `Requiere ejecución manual`<br>`InterviewBooth.tsx:334-350`, `474-483`; `EvaluationReport.tsx:93-99` | — |
| B-09 | N2 · Mínimo de 2 turnos del servidor (criterio) | Con un solo turno del servidor, pulsar *Finalizar y Evaluar* | El criterio N2 pide 2 turnos o más; el comportamiento actual permite evaluar con uno (H-05) | `artifacts/qa/B-09-un-turno.png` | `Requiere ejecución manual`<br>`InterviewBooth.tsx:407-415`, `652`; `src/lib/schemas.ts:126` | — |

---

## 5. Trazabilidad a N1–N13

| Necesidad | Criterio de aceptación (resumen) | Checks de esta matriz | Cobertura |
|---|---|---|---|
| N1 · Hábito diario | Práctica completa en 3 min o menos, repetible sin fricción y registrada por entidad | B-01, B-02, B-05, B-08, L-01 | Completa |
| N2 · Retener mejor que el curso pasivo | Cada práctica exige 2 turnos o más del servidor y genera feedback por sesión | B-01, B-03, B-09 | Parcial: el mínimo de 2 turnos no se exige (H-05) |
| N3 · Medir comportamiento real | Rúbrica 0–4 estable, alertas binarias y resultado persistido | B-03, B-04, R-01, R-04 | Completa |
| N4 · Autonomía de cada entidad | Crear, previsualizar y publicar sin depender del equipo central | T-01 a T-05 | Completa |
| N5 · Cerrar brechas priorizadas | El set cubre los perfiles y la evaluación exige ruta con confirmación P2.9 | B-03, B-04 | Parcial: no audita los 7 escenarios semilla |
| N6 · Impacto medible | El tablero refleja una sesión nueva, 4 semanas, 3 entidades y sólo agregados | C-01 a C-04, R-04 | Completa |
| N7 · Privacidad por diseño | Cero PII, hash irreversible, cookie `HttpOnly` y sólo agregados | L-04, P-01 a P-06 | Completa |
| N8 · Stack de la Alcaldía | `pnpm build` y despliegue pasan, con smoke tests | Sección 3 (contrato HTTP) | Parcial: build, Docker y Azure se validan en CI y README |
| N9 · Accesibilidad y baja fricción | Todo el flujo funciona sin micrófono, con voz `es-CO` y copy claro | V-01 a V-10, B-06 | Completa |
| N10 · Resiliencia | Mocks, `Promise.allSettled`, `maxDuration` y lecturas sin caché | R-01 a R-04, Sección 3 | Completa |
| N11 · No reemplaza la certificación | El copy no promete certificación | B-07 | Completa |
| N12 · Multicanal (piloto) | Escenario con canal y encuadre por canal | Sin check | No cubierta: piloto fuera de esta matriz |
| N13 · Enlace compartible (piloto) | Copiar o abrir el enlace asocia la práctica a la entidad | T-03 | Parcial: sólo el enlace `?scenario=` |

---

## 6. Registro de ejecuciones

Una fila por corrida completa de la matriz (local y Vercel). La fecha y el estado de cada fila de la sección 4 se actualizan en la misma corrida.

| Fecha | Entorno | Ejecutor | Resultado global | Evidencia (carpeta `artifacts/`) | Observaciones |
|---|---|---|---|---|---|
| 2026-12-13 | Vercel HTTPS `https://confia-govtech.vercel.app` (`origin/main` `186a4dd`), Edge headless 1440×900 | Kevin (@KevinSRDev), script `tests/qa-demo-matrix.mjs` | `PASA CON HALLAZGOS` (automatizado; falta la pasada con micrófono) | `artifacts/qa/` (`L-01`, `L-03`, `T-01`, `C-01`, `B-01`, `resumen.json`) | 9/9 checks, tres corridas. H-01 no se reproduce en el deploy; H-02 vigente hasta el PR #114; B-01 sin scroll del compositor. |
| 2026-12-13 | Vercel HTTPS, Edge con micrófono sintético (WAV de TTS) | Kevin (@KevinSRDev), script `tests/qa-mic-checklist.mjs` | `PASA` | `artifacts/qa/mic/` (`V-*.png`, `B-*.png`, `resultados.json`, `run-completa.log`) | 14/15 PASA y V-01 certificado en vivo con voz humana: «Buenos días, necesito ya con el subsidio de vivienda.» (`artifacts/qa/mic/live/V-01-live.json`). V-09 muestra «Permiso de micrófono denegado» (H-04 resuelto). |
| `AAAA-MM-DD` | Local: `pnpm dev`, Chrome `<versión>`, Windows | `<nombre>` | `PASA` / `PASA CON HALLAZGOS` / `NO PASA` | `artifacts/qa/AAAA-MM-DD-local/` | Enlaces a capturas por ID |
| `AAAA-MM-DD` | Vercel HTTPS: `https://<deploy>` | `<nombre>` | `PASA` / `PASA CON HALLAZGOS` / `NO PASA` | `artifacts/qa/AAAA-MM-DD-vercel/` | Enlaces a capturas por ID |

Reglas de llenado:

1. **Resultado global**: `PASA` sólo si todas las filas están en verde y no hay P0 abierto (criterio de la issue #13). `PASA CON HALLAZGOS` cuando los hallazgos son de severidad baja o media y están registrados. `NO PASA` si falla un criterio P0 (voz, evaluación, login, privacidad o frescura del tablero).
2. **Evidencia**: cada fila que se ejecute debe tener su archivo en `artifacts/qa/<ID>-<slug>.<ext>`; si no hay captura, la fila no se marca como aprobada. `artifacts/` está ignorado por git: adjuntar las capturas al PR o a la issue #13.
3. **Fallas**: una fila en rojo se registra con su ID y se abre incidencia con severidad P0/P1, referenciando el hallazgo correspondiente de la sección 7.
4. **Entorno**: indicar si hubo `GEMINI_API_KEY` y `FIRECRAWL_API_KEY` reales o si se corrió en modo degradado, porque cambia lo que demuestran R-03, T-02 y B-04.

---

## 7. Hallazgos

Hallazgos de la revisión de código al escribir esta matriz. Ninguno se corrigió aquí: esta entrega es sólo documentación.

| ID | Severidad | Hallazgo | Evidencia (archivo:línea) | Impacto | Recomendación |
|---|---|---|---|---|---|
| H-01 | Media | `README.md` indica `NEXT_PUBLIC_APP_ENV=production` en Vercel, pero los 3 accesos demo de 1 clic sólo se habilitan si esa variable no es `production` y `DEMO_ACCOUNTS=1`. Siguiendo el README al pie de la letra, el jurado no ve los botones demo. | `README.md:125`; `src/lib/auth/demo-accounts.ts:45-50`; `docs/AUTH.md:81-83`; `.env.example:20-22` | L-01 falla en el deploy si se configura como dice el README. El login con documento y contraseña sigue funcionando. | Usar `NEXT_PUBLIC_APP_ENV=demo` en Vercel durante la hackatón (como ya indican `.env.example:21` y `AUTH.md:81`) y corregir `README.md:125`, o declarar explícitamente que el deploy de producción no muestra botones demo. |
| H-02 | Baja | El botón de `/impacto` se llamaba *Actualizar datos*, no *Actualizar sin caché* como pide la issue #13. La relectura sin caché sí estaba implementada (`fetch` con `cache: "no-store"` y `force-dynamic` en la API). **Corregido en el PR #114**: la etiqueta ya dice *Actualizar sin caché* cuando ese PR mergee. | `src/app/impacto/page.tsx:203-214`, `72`; `src/app/api/dashboard/route.ts:8`, `29` | El criterio funcional se cumplía; la etiqueta no coincidía con el guion de QA ni con el lenguaje de la issue. | Renombrar a *Actualizar sin caché* (hecho) y verificar la etiqueta en la próxima corrida del script. |
| H-03 | Baja | No existe un plazo propio para el Coach: `Promise.allSettled` espera a ambas promesas antes de guardar. Con 12 s por intento y un reintento (`GEMINI_TIMEOUT_MS`), el peor caso ronda 24 s antes de degradar, dentro de `maxDuration = 30` pero sin margen para arranque en frío y escritura en PostgreSQL. | `src/app/api/evaluate/route.ts:133-149`, `33`; `src/lib/ai/gemini-client.ts:3`, `245-264` | "Si el Coach tarda, los 4 puntajes se guardan igual" se cumple sólo si la función no es abortada por la plataforma. Un Coach que se cuelgue más allá de ese presupuesto sí puede tumbar la respuesta y perder el guardado. | Añadir un `AbortController` o `Promise.race` con plazo propio para el Coach (por ejemplo 8 s) y persistir con el feedback degradado sin esperar al proveedor. |
| H-04 | Baja | `recognition.onerror` no recibía el código de error y siempre mostraba "No se detectó audio claro". **Resuelto en el deploy actual**: `not-allowed` muestra «Permiso de micrófono denegado. Habilítalo en tu navegador o escribe tu respuesta.» (verificado por V-09 con `NotAllowedError` simulado). Origen inseguro y fallo de red siguen con aviso genérico. | `src/components/interview/useVoiceBooth.ts:107`, `478-481`; evidencia `artifacts/qa/mic/V-09-permiso.png` | Ya no se confunde permiso denegado con falta de audio; queda el matiz de origen inseguro. | Nada para permiso; opcional: distinguir origen inseguro y fallo de red. |
| H-05 | Media | El criterio de aceptación de N2 ("cada práctica exige 2 turnos o más del servidor") no se exige: *Finalizar y Evaluar* se habilita con 1 turno y el esquema acepta una transcripción de 2 elementos (el saludo inicial del ciudadano más una respuesta). | `src/components/interview/InterviewBooth.tsx:407-415`, `652`; `src/lib/schemas.ts:126` | Se puede evaluar una práctica de un solo turno, contra el criterio declarado en el contexto maestro. Afecta la interpretación de los resultados de la demo. | Exigir 2 turnos del servidor para habilitar *Finalizar y Evaluar* (y validarlo en `POST /api/evaluate`), o corregir el criterio de N2 si el producto decide permitir uno. |
| H-06 | Baja | El tope de 3–4 turnos se aplica sólo en el cliente. `POST /api/chat` no impone cierre y `EvaluateRequestSchema` acepta hasta 24 turnos de transcripción, así que una llamada directa a la API puede superar el máximo. | `src/components/interview/InterviewBooth.tsx:52`, `143-151`; `src/lib/schemas.ts:126`; `src/app/api/chat/route.ts:7-48` | La demo por interfaz no se desborda; la invariante de scope lock no está garantizada a nivel de API. | Validar el máximo de turnos del servidor en el esquema o en la ruta de chat/evaluate, con error 400 explícito. |
| H-07 | Media | El refactor de voz de #96 dejó de cancelar la locución del ciudadano al enviar un turno: `handleSendTurn` sólo detiene la escucha y `submitServerTurn` no llama a `cancelSpeech`; la locución previa sigue sonando hasta que llega la respuesta y se habla la nueva. Incumple AGENTS §4.7 («cancelar TTS al enviar turno»). | `src/components/interview/InterviewBooth.tsx:367-371`, `134-214`; `src/components/interview/useVoiceBooth.ts:386`, `164-169` | El ciudadano sigue hablando mientras se envía el turno; si el micrófono se reabre antes de que termine, el anti-eco queda expuesto. | Llamar `voice.cancelSpeech()` al inicio de `handleSendTurn` (y en el atajo de teclado que envía) antes de `submitServerTurn`. |
