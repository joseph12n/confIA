# CONTEXTO-MAESTRO — ConfIA

> **Documento de contexto de producto y trazabilidad de necesidades.** Léelo antes de implementar cualquier cambio. Responde tres preguntas: **qué problema oficial resuelve ConfIA**, **qué necesidades concretas cumple el desarrollo** y **cómo saber si una implementación es correcta**. La evidencia completa está en [`docs/insumos-hackaton-govtech.md`](insumos-hackaton-govtech.md); las reglas técnicas y de propiedad, en [`AGENTS.md`](../AGENTS.md); el plan de ejecución de 24 h, en [`docs/plan-maestro.md`](plan-maestro.md).

## 0. Vigencia y jerarquía documental

- **Este documento** manda en **producto y necesidades** (qué problema, para quién, con qué criterio de aceptación).
- **[`AGENTS.md`](../AGENTS.md)** manda en **reglas técnicas, visuales y de propiedad**.
- **[`docs/plan-maestro.md`](plan-maestro.md)** es el **plan de ejecución escrito para la hora 0**; el repo ya está scaffolded (contratos, endpoints mock, 3 vistas, CI y smoke tests), así que sus referencias a “repo vacío” son históricas.
- **[`docs/insumos-hackaton-govtech.md`](insumos-hackaton-govtech.md)** es la **evidencia**; si una cifra no está allí o en el seguimiento 2026 citado, no es dato oficial.

**Regla de conflicto:** producto → este documento; técnica → `AGENTS.md`; evidencia → insumos. Si dos documentos discrepan en una cifra, gana la fuente primaria y se corrige el resto.

> **Nota de vigencia (#34 + #52/#54, dic-2026):** el identificador anónimo
> `participant_key` (cookie opaca `confia_pid`, sin firma y sin privilegios)
> sigue vigente y operativo como respaldo demo. Adicionalmente, el dueño autorizó
> para la demo un **login básico con JWT (`HS256`)** (**#52** y **#54**) por
> documento (`document_hash` `HMAC-SHA256`, nunca texto plano) y contraseña
> creada únicamente por script (`scrypt`, con alertas no bloqueantes para
> cambiarla) para seccionar usuarios y mostrar métricas/puntos personales en su
> entorno privado. `/impacto` mantiene únicamente agregados por entidad sin PII
> ni rankings individuales; el SSO institucional queda para evolución
> post-hackathon.

## 0.1 Estado actual del repo (referencia)

El repo ya tiene: contratos Zod (`src/lib/schemas.ts`), fórmula de scoring (`src/lib/scoring.ts`), esquema/seed SQL (`db/`), capa Gemini modular, 6 endpoints con mocks válidos, 3 vistas base (`/`, `/entidades`, `/impacto`), CI y `tests/smoke-api.mjs`. El cuello de botella ya no es el andamiaje: es **conectar datos reales, pulir la evaluación y demostrar impacto**.

---

## 1. Resumen ejecutivo

**ConfIA** es el *Gimnasio Diario de Cuidadores de la Confianza*: una micro-práctica conversacional de 2 minutos (3–4 turnos) con un ciudadano bogotano simulado, seguida de una evaluación objetiva e independiente del chat. Convierte capacitaciones puntuales en hábito diario medible por competencia y entidad, sin exponer datos personales reales (Ley 1581 de 2012).

- **Usuario primario:** servidor público de la Secretaría General / Red CADE / Alcaldías Locales / Secretaría Distrital del Hábitat.
- **Usuario secundario:** líder de entidad que necesita escenarios propios sin depender del equipo central.
- **Usuario decisor:** Alcaldía de Bogotá, que necesita ver si la atención cambia y dónde priorizar.
- **Track oficial:** Empleabilidad — Alcaldía de Bogotá, estrategia *Cuidadores de la Confianza* (GovTech Hackathon 2026).

**Tesis del producto:** el programa ya entrena a mucha gente; el problema es que **la mayoría va una sola vez**, **la modalidad pasiva retiene poco** y **las encuestas actuales están en el techo y no discriminan**. ConfIA ataca la recurrencia y la medición, no reemplaza el programa de formación ni la certificación oficial.

---

## 2. El problema (evidencia oficial)

### 2.1. El programa entrena, pero no genera hábito

Datos agregados del seguimiento 2026 de *Cuidadores de la Confianza* (marzo–noviembre de 2026):

| Hallazgo | Dato |
|---|---|
| Servidores entrenados | **5.773** |
| Sesiones diferentes | **116** |
| Registros de asistencia | **18.289** |
| Asistió a una sola sesión | **57 %** (mediana = 1; promedio = 3,16) |
| Listos para certificarse (≥ 3 sesiones, regla inferida) | **1.621 (28 %)** |
| Con 2 sesiones (a una acción de certificarse) | **886** (convertirlas subiría certificaciones ~**+55 %**) |
| 10 % más activo | concentra el **48 %** de las asistencias |
| Retorno según modalidad de entrada | virtual sincrónica **51 %** · presencial **30 %** · asincrónica **11 %** |
| Captación de nuevos | 1.899 en marzo → 383 en octubre |
| Brecha entre entidades | **92 %** de certificación (Subred Centro Oriente) vs. **2–3 %** (Personería, Subred Sur) |
| Entidades grandes con alto volumen | SDG 23 %, SED 17 %, SDP 20 % |

**Implicación:** el cuello de botella no es la cobertura, es la **recurrencia** y la **conversión a certificación**. El factor decisivo parece ser si la entidad convoca u obliga a sus equipos, no el contenido.

### 2.2. La medición actual no discrimina

- Satisfacción: **97,7 %** califica 4 o 5; medias por sesión entre **4,36 y 4,89**.
- Quiz de 5 preguntas: media **4,43/5**, **59 %** de puntajes perfectos, solo 3 % por debajo de 3.
- La nota de la primera sesión **no predice** si la persona vuelve.

**Implicación:** ni la satisfacción ni el quiz sirven como señal principal de mejora en ventanilla. Se necesita una evaluación de **comportamiento** separada del chat y con rúbrica explícita.

### 2.3. El servicio tiene brechas medibles (encuestas SEP 2026)

12.977 encuestas de percepción (corte 11-dic-2026): 9.908 presenciales, 2.276 telefónicas, 793 virtuales.

| Indicador | Presencial | Telefónica | Virtual |
|---|---:|---:|---:|
| Consultas resueltas | 95,2 % | 80,7 % | **69,5 %** |
| Recomendaría el servicio | 97,3 % | 84,7 % | **71,0 %** |
| Tiempo de espera (4–5) | 94,0 % | **74,3 %** | **59,9 %** |
| Lenguaje claro (4–5) | — | 84,3 % | **69,4 %** |
| Calidad de la solución cuando se resuelve | 98,3 % | 97,0 % | 90,7 % |

**Implicación:** el problema no es la calidad percibida de la respuesta; es **acceso, espera, contacto y cierre del caso**. El canal virtual es el más crítico y el telefónico tiene una brecha fuerte de oportunidad.

### 2.4. Las necesidades de cualificación (FT-177 2025)

- 258 aportes de la encuesta de satisfacción 2024: inteligencia emocional y estrés (**18 %**), enfoque diferencial/discapacidad/género/ciudadanos difíciles (**14 %**), humanización y protocolos (**9 %**).
- Protocolos en módulo (cliente incógnito): confirmación de claridad y completitud (**P2.9**) en **65 %** (Alcaldías Locales) y **72 %** (Otras Entidades); saludo cordial **70 %** (Otras Entidades; Red CADE 86 %); trato por nombre **68 %** (Alcaldías Locales; Red CADE 88 %).
- Atención diferencial (medición 2024, con el Manual vigente entonces; hoy v3): conocimiento del Manual **68 %** (Alcaldías Locales) y **70 %** (Otras Entidades); persona mayor **68 %** (Otras Entidades); población campesina **65 %** (Alcaldías Locales); comunidades étnicas **74 %** (Red CADE / Alcaldías Locales).
- Entidades priorizadas oficialmente: **Secretaría Distrital del Hábitat** (IDSC 59,4 %), **Alcaldías Locales** (77 % diferencial, 65 % en P2.9) y **Secretaría General — Red CADE** (96 % protocolos, foco de socialización de la Directiva 010 de 2025).

### 2.5. El estándar es el Manual de Servicio v3

El Manual (Directiva 010 de 2025) fija principios (accesibilidad, atención diferencial, ciudadanía como razón de ser, confianza, transparencia…), competencias del servidor (empatía, comunicación efectiva, resolución de conflictos, adaptación…), derechos y deberes, normatividad, accesibilidad física/web/telefónica, lenguaje claro e incluyente y enfoques (derechos, poblacional, territorial, género, interseccionalidad). Los **4 ejes del Modelo de Servicio** son **Contener, Hacer, Reaccionar y Solucionar**.

---

## 3. Necesidades que cumple el desarrollo

Esta es la matriz de trazabilidad. **Si una propuesta no se puede mapear a una necesidad de esta tabla, está fuera de alcance.**

| ID | Necesidad | Evidencia | Cómo la cumple ConfIA | Criterio de aceptación verificable |
|---|---|---|---|---|
| **N1** | Convertir la formación en **hábito diario** | 57 % va una sola vez; mediana = 1 | Cabina de micro-práctica de 2 min (3–4 turnos) tras acceso rápido en `/login` (con 3 botones demo de 1 clic para el jurado), por voz o teclado | Una práctica completa se hace en ≤ 3 min, se puede repetir sin fricción y queda registrada por entidad. La recurrencia por usuario autenticado (con `document_hash` irreversible) permite medir hábito sin exponer PII |
| **N2** | **Retener** mejor que el curso pasivo | Asincrónico 11 % vs. sincrónico 51 % | Simulación activa con ciudadano dinámico y feedback inmediato, no video/LMS | Cada práctica exige ≥ 2 turnos del servidor y genera feedback por sesión; no hay ruta pasiva |
| **N3** | **Medir comportamiento real**, no satisfacción | 97,7 % en 4–5 y quiz 4,43/5 no discriminan | Evaluador independiente del chat (Gemini calibrado): 4 competencias 1.0–10.0 + 2 alertas ≥ 0,6 | Rúbrica 0–4 documentada y estable; evaluación separada del chat; alertas binarias; resultado persistido |
| **N4** | Dar **autonomía a cada entidad** | Brecha 92 % vs. 2–3 %; SDG 23 %, SED 17 %, SDP 20 % | `/entidades`: crear escenario desde URL oficial (Firecrawl) o texto en ~30 s, previsualizar y publicar | Crear → previsualizar → publicar funciona; el escenario queda asociado a la entidad; no depende del equipo central |
| **N5** | Cerrar **brechas de atención** priorizadas | P2.9 65–72 %; saludo 70 %; nombre 68 %; Manual 68–70 %; persona mayor 68 %; campesina 65 %; étnica 74 % | 6 escenarios semilla actuales + 1 escenario obligatorio campesino/étnico + evaluación que exige ruta concreta y confirmación (P2.9) + enfoque diferencial | El set cubre persona mayor, discapacidad, migrante, crisis, tecnicismos, fila/ping-pong y campesino/étnico; `resolution` exige siguiente paso y confirmación; el feedback cita principios del Manual |
| **N6** | Dar a la Alcaldía **impacto medible** | Necesidad de saber si la atención cambia; encuestas saturadas | `/impacto`: última práctica, evolución semanal, comparativa entre entidades y brecha prioritaria, sin caché | El tablero refleja una sesión nueva; serie de 4 semanas; 3 entidades priorizadas; solo agregados, sin PII |
| **N7** | **Privacidad por diseño** (Ley 1581) | El tablero original expuso datos personales y credenciales con *Publish to web* | El acceso en `/login` valida el documento (6–10 dígitos) y lo guarda únicamente como hash irreversible `HMAC-SHA256` (`document_hash` + contraseña `scrypt` + cookie `HttpOnly`). Nunca se almacena documento en claro, correos ni teléfonos; `practice_sessions` y `/impacto` muestran solo alias demo y agregados | Revisión de esquema: ninguna columna con documento en texto plano, correo ni teléfono; `users` guarda solo `document_hash`; `practice_sessions` guarda solo alias, transcripción, puntajes y feedback |
| **N8** | **Montarse en el stack de la Alcaldía** | Requisito del jurado (bases del evento): Node/React, PostgreSQL, Docker/K8s/Azure | Next.js 15 + PostgreSQL + Dockerfile + compose + arquitectura Azure/AKS documentada | `pnpm build` y `docker build` pasan; smoke tests; README con arquitectura Azure |
| **N9** | **Accesibilidad y baja fricción** | Manual v3: accesibilidad y lenguaje claro; servidor con carga laboral | Voz `es-CO` push-to-talk + input editable; fallback completo por teclado; contraste y `prefers-reduced-motion` | Todo el flujo funciona sin micrófono; navegación por teclado; copy claro; sin dependencia de audio |
| **N10** | **Resiliencia y demo en 24 h** | Hackatón, APIs externas pueden fallar | Mocks/fixtures válidos, `Promise.allSettled`, `maxDuration = 30`, sin caché en lecturas, 1 reintento JSON | La app corre sin API keys; si falla el Coach no se pierden puntajes; CI verde; smoke tests pasan |
| **N11** | **No reemplazar la certificación oficial** | La regla de 3+ sesiones es inferida; la certificación la otorga el programa | ConfIA practica y evalúa, pero no certifica ni emite juicios laborales | El copy no promete certificación; el tablero muestra práctica, no estado oficial de certificación |
| **N12** | Cerrar brechas **multicanal** (**piloto**) | SEP 2026: virtual 69,5 % de resolución y 59,9 % en espera; telefónico 80,7 % de resolución y 74,3 % en espera; 55,6 % sin comunicación | Escenarios etiquetados por canal (`presencial` / `telefónico` / `virtual`) y simulador que adapta el encuadre; al menos 1 semilla por canal | El escenario declara canal; el flujo cambia el encuadre (ventanilla, llamada, chat); el tablero puede segmentar por canal |
| **N13** | Activar **convocatoria y equipos** (**piloto**) | La certificación depende de si la entidad convoca u obliga (92 % vs. 2–3 %) | Enlace compartible por entidad/escenario (con acceso rápido de 1 clic o cuenta propia) que atribuye la sesión a la entidad | Copiar/abrir el enlace funciona; la práctica queda asociada a la entidad; el tablero muestra adopción por entidad |

**Fase:** N1–N11 son MVP. N12 (multicanal) y N13 (enlace compartible) son **piloto prioritario**: no bloquean la demo de 24 h.

### Lo que ConfIA **no** resuelve (límites honestos)

- **No reemplaza** el programa de formación, la certificación ni la decisión de convocatoria de cada entidad.
- **No mide resultados ciudadanos reales**: mide desempeño en un simulacro; la correlación con ventanilla debe validarse.
- **No es un instrumento oficial** de evaluación de servidores ni sirve para decisiones de personal.
- **No corrige** la calidad de datos del tablero original ni la exposición del *Publish to web*; solo evita replicar el riesgo.
- **No garantiza** que la entidad use los escenarios; la adopción es organizacional.

---

## 4. Usuarios y trabajos por hacer

| Rol | Trabajo por hacer | Qué necesita de ConfIA | Qué NO necesita |
|---|---|---|---|
| **Servidor público** | Practicar en los tiempos muertos del día y recibir feedback accionable | 2 min, acceso rápido por documento/alias o botón demo, voz o teclado, reporte claro y 1 micro-hábito | Otro curso largo, otro quiz, otra encuesta |
| **Líder de entidad** | Mantener escenarios al día según su protocolo real | Crear/editar desde URL oficial o texto en 30 s, previsualizar y publicar | Depender del equipo central para cada cambio |
| **Alcaldía / Secretaría** | Saber si la atención cambia y dónde priorizar | Serie semanal, comparativa por entidad, brecha prioritaria, sin PII | Un tablero con datos personales o métricas saturadas |
| **Equipo Cuidadores de la Confianza** | Escalar la estrategia sin multiplicar sesiones | Escenarios reutilizables y evidencia agregada | Un LMS nuevo o una certificación paralela |

---

## 5. Alcance del MVP (24 h)

**Sí construimos**

- Acceso por rol real en `/login`: registro abierto con validación lógica (documento 6–10 dígitos guardado como hash `HMAC-SHA256` + contraseña `scrypt` + código institucional opcional por entidad) + 3 cuentas demo de 1 clic (`Servidor Público` → `/`, `Líder de Entidad` → `/entidades`, `Alcaldía de Bogotá` → `/impacto`) y botón *Cerrar sesión* en el header.
- `/`: cabina de entrevista tú a tú (voz `es-CO` + teclado) y reporte del Evaluador de Confianza (4 puntajes, 2 alertas, tabla *Lo que dijiste vs. Cómo decirlo mejor*, 1 micro-hábito).
- `/entidades`: fábrica de escenarios desde URL oficial (Firecrawl, máx. 7.000 chars) o texto, con vista previa editable y publicación.
- `/impacto`: tablero sin caché con última práctica, KPIs, evolución semanal, comparativa y brecha prioritaria.
- Paquete institucional: PostgreSQL, Docker, compose, arquitectura Azure/AKS y smoke tests.

**No construimos** (scope lock)

- OAuth externo, recuperación por correo/SMS ni almacenamiento de documentos en texto plano, correos o teléfonos.
- Voz en streaming (WebRTC, ElevenLabs, OpenAI Realtime).
- Segunda base analítica u ORM distinto de `pg` SQL directo.
- Conversaciones infinitas: 3–4 turnos + *Finalizar y Evaluar*.
- PWA offline, push, gradientes neón o animaciones en Canvas/WebGL.

Detalle de rutas, contratos y prompts en [`docs/plan-maestro.md`](plan-maestro.md).

---

## 6. Requisitos funcionales (resumen)

| Componente | Requisito | Criterio de aceptación |
|---|---|---|
| `/` | Elegir entidad, escenario y alias; conversar 3–4 turnos; finalizar y evaluar | Flujo completo con y sin micrófono; evaluación en ≤ 30 s; reporte visible |
| `POST /api/chat` | Turno del ciudadano simulado (Gemini) con respuesta JSON (`reply`, `emotionLevel`, `shouldWrapUp`) | Respuesta válida según Zod; sin Markdown; ≤ 55 palabras; reacción al trato del servidor |
| `POST /api/evaluate` | Evaluador + Coach + guardado en paralelo | `Promise.allSettled`; 4 puntajes + 2 alertas; si falla el Coach se conservan puntajes y guardado |
| `/entidades` + `POST /api/scenarios/generate` | Generar borrador desde URL/texto | Firecrawl `onlyMainContent`, ≤ 7.000 chars; borrador editable; 3 puntos de protocolo |
| `POST /api/scenarios` | Publicar escenario | Validación Zod; asociado a entidad; disponible en `/api/entities` |
| `GET /api/entities` | Listar entidades y escenarios | `force-dynamic`; incluye las 3 entidades priorizadas |
| `/impacto` + `GET /api/dashboard` | KPIs, última práctica, serie, comparativa y brecha | `force-dynamic`, `cache: 'no-store'`; refleja la última sesión; solo agregados |
| `/login` y `/api/auth/*` *(planificado)* | Registro e ingreso por documento (6–10 dígitos, hash `HMAC-SHA256`), contraseña (`scrypt`), código institucional opcional y 3 botones demo | Cookie `HttpOnly` firmada; redirección por rol (`/` · `/entidades` · `/impacto`); botón *Cerrar sesión* en header |
| `GET /` y navegación | Header autenticado por rol y estética cívica | Muestra entidad/rol activo + *Cerrar sesión*; tokens del sistema visual; `tabular-nums`; sin cards anidadas |

---

## 7. Requisitos no funcionales (invariantes)

1. **Privacidad (Ley 1581):** nunca guardar documento en texto plano, correo ni teléfono; la tabla `users` almacena únicamente `document_hash` (`HMAC-SHA256`), contraseña (`scrypt`) y alias visible; `practice_sessions.server_name` y `/impacto` exponen solo alias y agregados.
2. **Scoring único:** `scaleRawScore()` (`0..4 → 1.0..10.0`) y `ALERT_THRESHOLD = 0.6` desde `src/lib/scoring.ts`.
3. **Fail-soft:** `Promise.allSettled` en `/api/evaluate`; nunca perder puntajes por el Coach.
4. **Degradación limpia:** sin `GEMINI_API_KEY` o `FIRECRAWL_API_KEY`, los endpoints funcionan con mocks/fixtures.
5. **Sin caché:** `force-dynamic` en `GET /api/entities` y `GET /api/dashboard`; `cache: 'no-store'` en el cliente.
6. **Timeouts:** `maxDuration = 30` en `/api/evaluate` y `/api/scenarios/generate`.
7. **Voz anti-eco:** `speechSynthesis.cancel()` al hablar, enviar o cambiar de vista; `lang = 'es-CO'`.
8. **Accesibilidad:** flujo completo por teclado; contraste; respeto a `prefers-reduced-motion`.
9. **Verificación:** `pnpm typecheck && pnpm lint && pnpm build` y `pnpm test:smoke` si se tocan APIs.
10. **Sin secretos en repo:** solo `.env.example`; secretos por entorno/Azure Key Vault.

---

## 8. Datos y contratos

**3 tablas PostgreSQL** (detalle en [`db/schema.sql`](../db/schema.sql)):

- `entities`: `id`, `slug` (UNIQUE), `name`, `description`, `created_at`. Seed: Red CADE, Alcaldías Locales, Secretaría Distrital del Hábitat.
- `scenarios`: `id`, `entity_id` (FK, índice), `title`, `tramite_context`, `citizen_persona`, `initial_message`, `protocol_points_json`, `source_url`, `created_at`. 6 escenarios semilla actuales + 1 obligatorio (campesino/étnico) = 7.
- `practice_sessions`: `id`, `entity_id` (FK, índice), `scenario_id` (FK), `server_name` (alias), `transcript_json`, `score_empathy`, `score_clarity`, `score_deescalation`, `score_resolution`, `flag_defensive_prob`, `flag_no_route_prob`, `evaluation_engine` (`gemini` | `mock`), `feedback_json`, `created_at` (índice).

**Competencias y ejes** (rúbrica 0–4 → 1.0–10.0):

| Competencia | Eje del Modelo de Servicio | Qué mide |
|---|---|---|
| `empathy` | **Contener** | Empatía, trato digno y enfoque diferencial |
| `clarity` | **Hacer** | Lenguaje claro e incluyente (Manual v3) |
| `deescalation` | **Reaccionar** | Inteligencia emocional y manejo de tensión |
| `resolution` | **Solucionar** | Ruta concreta + confirmación tipo P2.9 |

**Alertas:** `defensive_tone` (tono defensivo, cortante, sarcástico o culpa a otro) y `no_clear_route` (sin siguiente paso concreto o sin confirmar comprensión), activas con probabilidad ≥ 0,6.

---

## 9. Métricas de éxito

**Para la demo (24 h)**

- Práctica completa en ≤ 3 min; evaluación en ≤ 30 s.
- Escenario creado desde URL/texto en ≤ 30 s.
- El tablero refleja la última sesión y la curva semanal se mueve.
- Cero PII en BD y en UI; build + smoke tests en verde.

**Para el producto (piloto real)**

- **Recurrencia:** en el MVP, sesiones por entidad; en el piloto, por dispositivo seudónimo (ID local, sin PII) y % de dispositivos que repiten en la semana. El MVP no mide personas.
- **Conversión:** avance hacia la certificación oficial usando los agregados que comparta el programa (nunca datos personales).
- **Desempeño:** evolución de los 4 puntajes; reducción de alertas.
- **Adopción:** entidades con escenarios propios, enlaces compartidos y prácticas semanales.
- **Servicio (externo):** resolución, tiempo de espera y lenguaje claro en las encuestas SEP.

**Guardrails:** no usar la satisfacción (97,7 %) como KPI principal; no usar el quiz (4,43/5) como prueba de aprendizaje; no tomar decisiones de personal con los puntajes.

---

## 10. Supuestos, riesgos y límites

| Tipo | Descripción | Mitigación |
|---|---|---|
| Supuesto | La certificación exige 3+ sesiones (regla inferida del tablero, no documentada oficialmente) | Validar con el equipo del programa antes de usarla en copy |
| Supuesto | Las 4 competencias y la rúbrica son una propuesta alineada al Manual/FT-177, no un instrumento oficial | Validación con la Secretaría; documentar como propuesta |
| Supuesto | La evaluación con Gemini correlaciona con desempeño real en ventanilla | Estudio de validación con pares y muestras |
| Riesgo | Inconsistencia del evaluador entre ejecuciones | Rúbrica cerrada, JSON estricto, 1 reintento, muestreo humano |
| Riesgo | Firecrawl bloqueado/cambiado o sin créditos | Fallback a texto pegado; mocks |
| Riesgo | Latencia/costos de Gemini | `maxDuration = 30`, timeout, fail-soft, mocks |
| Riesgo | Exposición de PII o secretos | Cero PII por diseño; `.env.example`; revisión de esquema |
| Riesgo | Sobreajuste a la demo (datos semilla) | Etiquetar Semana 4 como semilla; no presentar como dato real |
| Riesgo | Voz no disponible (navegador/HTTPS/micrófono) | Flujo por teclado completo; mensajes claros |
| Límite | El tablero mide práctica simulada, no atención real | Comunicarlo explícitamente; complementar con SEP |

---

## 11. Cómo validar una implementación (checklist)

1. ¿La feature se mapea a una necesidad **N1–N13**? Si no, sobra.
2. ¿Ataca **recurrencia/certificación** o solo “da capacitación”?
3. ¿Usa el **Manual v3** como estándar (principios, competencias, P2.9, lenguaje claro, enfoque diferencial)?
4. ¿Mide **comportamiento** con rúbrica explícita y separada del chat, o vuelve a la satisfacción/quiz?
5. ¿Protege el acceso por rol y los datos personales (**`document_hash` irreversible**, cero PII en analítica) y funciona **sin micrófono**?
6. ¿Respeta el **scoring único**, las alertas ≥ 0,6 y el fail-soft?
7. ¿El tablero refleja la última sesión **sin caché** y solo con agregados?
8. ¿La creación de escenarios es **autónoma** (URL/texto) y queda asociada a la entidad?
9. ¿Pasa `typecheck`, `lint`, `build` y `smoke`?
10. ¿El copy evita prometer certificación oficial o decisiones laborales?

---

## 12. Glosario y fuentes

- **Cuidadores de la Confianza:** programa de cualificación en habilidades para el servicio de la Secretaría General.
- **PPDSC:** Política Pública Distrital de Servicio a la Ciudadanía (CONPES D.C. 03 de 2019).
- **FT-177:** informe de necesidades de cualificación 2025 (formato 4222000-FT-177, v06).
- **P2.9:** protocolo de confirmación de claridad y completitud de la orientación (cliente incógnito).
- **IDSC:** Índice Distrital de Servicio a la Ciudadanía (Veeduría Distrital).
- **SEP:** encuestas de percepción del servicio (presencial, telefónica y virtual) 2026.
- **SuperCADE / Red CADE:** red de puntos de atención de la Alcaldía.
- **Manual v3 / Directiva 010 de 2025:** estándar de servicio del Distrito Capital.
- **4 ejes:** Contener, Hacer, Reaccionar, Solucionar.

**Fuentes primarias del repo**

- [`docs/insumos-hackaton-govtech.md`](insumos-hackaton-govtech.md): consolidado 2026, FT-177 2025, Manual v3, encuestas SEP 2026 y seguimiento Cuidadores 2026.
- [`docs/plan-maestro.md`](plan-maestro.md): plan de 24 h, alcance, prompts, cronograma y pitch.
- [`AGENTS.md`](../AGENTS.md) y [`CONTRIBUTING.md`](../CONTRIBUTING.md): reglas técnicas, propiedad de archivos y flujo Git.
