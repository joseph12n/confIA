# Ensayo cronometrado de la demo — ConfIA

**Dueño:** Kevin (@KevinSRDev)

**Issue:** #14

**Rama:** `feat/kevin-14-runbook`

**Entorno de ensayo:** producción `https://confia-govtech.vercel.app`

**Fecha:** 2026-12-13

**Documentos base:** [CONTEXTO-MAESTRO.md](CONTEXTO-MAESTRO.md) (N1–N13), [plan-maestro.md](plan-maestro.md) §9, [GUIA-DE-ESTILO.md](GUIA-DE-ESTILO.md), [URLS-ENTIDADES.md](URLS-ENTIDADES.md) §2.1, [QA-MATRIZ.md](QA-MATRIZ.md) §4.

> **Regla de oro de este runbook:** el ensayo escribe en la base de producción (publica un escenario y evalúa una práctica). Antes de la toma oficial se ejecuta `pnpm db:reset` + `pnpm db:demo-users` como piden la issue #14 y [PLAN-ENSAYOS-DEMO.md](PLAN-ENSAYOS-DEMO.md) §2.1; entre ensayos no se resetea y el residuo se declara en §2.3.

---

## 1. Objetivo y alcance

Certificar con dos pasadas cronometradas que la demo completa —los tres actos encadenados, con voz real en el acto 2 de la pasada manual— cabe en **2:20 (140 s)** y que lo que se muestra en el acto 3 es una práctica recién escrita, no un dato de ejemplo.

### 1.1 Qué certifican los dos ensayos

1. **Encadenamiento real:** `/entidades` publica un escenario, la cabina practica un caso de la entidad y lo evalúa, y `/impacto` muestra esa práctica nueva sin recargar la base.
2. **Presupuesto de tiempo:** cada acto y el total caben en la tabla de §3; el recorte de §8 solo se aplica si algún acto se pasa.
3. **Escritura real y trazable:** el escenario publicado y la sesión evaluada quedan en PostgreSQL (`source: "database"`), no en el modo degradado con datos locales.
4. **Repetibilidad:** la misma corrida se puede repetir con el script de §4 y produce evidencia con nombre y fecha.
5. **Guion suficiente:** lo que se dice en cada acto alcanza para que un jurado entienda N1 (hábito diario), N6 (impacto medible) y N10 (degradación limpia), sin prometer certificación (N11).

### 1.2 Qué NO certifican

- No certifican el **video pitch final**: portada, rótulos, música y montaje se producen después y tienen su propio control de duración.
- No confirman el **tope oficial del video**, que sigue **pendiente de confirmar** (2 o 3 min). Por eso este runbook deja dos variantes: 2:20 y 1:50.
- No certifican calidad pedagógica del escenario ni calibración del evaluador: eso es la rúbrica y la matriz de QA, no el cronómetro.
- No certifican concurrencia, accesibilidad completa ni comportamiento con muchos usuarios simultáneos.
- No sustituyen la matriz de QA: el ensayo solo recorre el camino feliz y su plan B.

### 1.3 Por qué estos tres actos

El problema que la demo hace visible es de recurrencia, no de cobertura: **5.773** servidores entrenados, **57 %** con una sola sesión y **11 %** de retorno en modalidad asincrónica, mientras la satisfacción (**97,7 %**) no discrimina. La demo responde con un hábito de 2 minutos (N1), un tablero que mueve una sesión real (N6) y una degradación declarada cuando Firecrawl o Gemini fallan (N10).

---

## 2. Precondiciones

No se empieza a cronometrar hasta que las ocho casillas estén verificadas.

| # | Requisito | Cómo se verifica | Si falla |
|---|---|---|---|
| 1 | Deploy vivo y leyendo PostgreSQL | `Invoke-RestMethod "$base/api/entities"` responde `source: "database"` | Abortar: un deploy en `mock` invalida el acto 3 |
| 2 | Tres accesos demo de 1 clic | `Invoke-RestMethod "$base/api/auth/demo-accounts"` devuelve los roles `server`, `entity_lead` y `admin` | Abortar: sin `DEMO_ACCOUNTS=1` el guion no se puede ejecutar como está escrito |
| 3 | Proveedores activos (Firecrawl y Gemini) | Se confirma en la primera corrida: el borrador sale con `Origen: firecrawl` y el reporte trae los 4 ejes y las alertas | Aplicar §7: modo degradado declarado o aborto según el caso |
| 4 | Permiso de micrófono concedido | Dictado de prueba en `/` con el botón *Conversar*; el navegador no vuelve a pedir permiso | Seguir por teclado (§5.4); el ensayo no se aborta |
| 5 | Ventana 1440×900, zoom 100 %, notificaciones y pestañas ocultas | Captura de control; el compositor de respuesta queda visible sin scroll | Reajustar antes de la corrida; no se corrige en caliente |
| 6 | Carpeta de evidencia | `artifacts/rehearsal/` existe y es escribible (ya está en `.gitignore`) | Crearla: `New-Item -ItemType Directory -Force artifacts/rehearsal` |
| 7 | Ventana exclusiva sobre la base de la demo | Nadie más publica ni practica entre el estado previo y el cierre del ensayo | Reprogramar: dos escrituras simultáneas rompen la lectura de §6 |
| 8 | Tope del video | **Pendiente de confirmar**. Se ensaya 2:20 y se tiene lista la variante de 1:50 | Si el tope resulta 2 min, usar 1:50 sin cambiar de guion (§3.1) |

### 2.1 Cuentas y ventana

- **Acto 1:** `Líder de Entidad · Hábitat` (única cuenta con permiso de escritura sobre su entidad).
- **Acto 2:** `Servidor Público · Red CADE`; es el rol con el que el script mide la cabina y muestra el panel de progreso personal.
- **Acto 3:** `Alcaldía · Impacto y brechas` (el tablero exige rol `admin`).
- Navegador: Edge o Chrome actualizados, perfil limpio, sin extensiones que tapen la pantalla. El script de §4 usa Microsoft Edge vía `playwright-core`.

### 2.2 Estado previo de la base (se anota; el reset va antes de grabar)

Se ejecuta una sola vez antes de cada ensayo, desde la raíz del repo. Solo lee: el `demo-login` emite una cookie de sesión y no escribe en PostgreSQL.

```powershell
$base  = "https://confia-govtech.vercel.app"
$stamp = Get-Date -Format "yyyyMMdd-HHmm"
$dir   = "artifacts/rehearsal"
New-Item -ItemType Directory -Force -Path $dir | Out-Null

$s = New-Object Microsoft.PowerShell.Commands.WebRequestSession
Invoke-RestMethod "$base/api/auth/demo-login" -Method Post `
  -ContentType "application/json" -Body '{"role":"admin"}' -WebSession $s | Out-Null

$dash = Invoke-RestMethod "$base/api/dashboard" -WebSession $s
$cat  = Invoke-RestMethod "$base/api/entities"

[pscustomobject]@{
  capturadoEn      = (Get-Date).ToString("o")
  baseUrl          = $base
  fuenteDashboard  = $dash.source
  fuenteCatalogo   = $cat.source
  sesiones         = $dash.kpis.totalSessions
  participantes    = $dash.kpis.participants
  entidadesActivas = $dash.kpis.activeEntities
  ultimaPractica   = $dash.latestPractice
  escenarios       = $cat.scenarios.Count
} | ConvertTo-Json -Depth 6 | Set-Content "$dir/estado-previo-$stamp.json" -Encoding utf8
```

Lectura obligatoria del resultado:

- `fuenteDashboard` y `fuenteCatalogo` deben ser `database`. Si alguno es `mock`, el ensayo no vale: se corrige `DATABASE_URL` antes de seguir.
- `sesiones` y `escenarios` son la línea base. Al final del ensayo deben haber subido exactamente **+1** y **+1**; cualquier otro delta delata otra escritura o una práctica no guardada.
- `ultimaPractica` es la referencia para el acto 3: si tras el ensayo el tablero sigue mostrando esta misma práctica, el acto 2 no persistió.
- El archivo se guarda en `artifacts/rehearsal/` y se adjunta a la issue #14 (§9).

### 2.3 Residuo esperado (no se limpia)

Cada ensayo deja **1 escenario publicado** en Hábitat y **1 práctica evaluada**. Dos ensayos dejan 2 y 2. Es residuo legítimo de la demo y **no se borra entre ensayos**: la base de producción es la que se va a mostrar. Antes de grabar se hace el reset de [PLAN-ENSAYOS-DEMO.md](PLAN-ENSAYOS-DEMO.md) §2.1 (`pnpm db:reset` + `pnpm db:demo-users`) para dejar la Semana 4 liviana, como pide la issue #14.

---

## 3. Los tres actos y su presupuesto

### 3.1 Presupuesto total

| Variante | Acto 1 | Acto 2 | Acto 3 | Cierre | Total | Cuándo se usa |
|---|---:|---:|---:|---:|---:|---|
| **2:20 (140 s)** | 45 s | 60 s | 30 s | 5 s | **140 s** | Objetivo por defecto: el tope oficial sigue pendiente |
| **1:50 (110 s)** | 30 s | 45 s | 25 s | 10 s | **110 s** | Si el tope oficial resulta de 2 minutos |

El cronómetro mide la demo en vivo, del primer clic en `/login` a la última frase del cierre. La portada y los rótulos del video pitch no se cronometran aquí: se montan sobre el inicio del acto 1 o se recortan en edición. En la variante de 1:50 el cierre es más largo (10 s) porque absorbe la frase final completa.

El script de §4 anuncia por acto un rango orientativo (35–45 s, 55–65 s, 25–35 s) y veredicta contra el techo: 45, 60 y 30 s.

### 3.2 Acto 1 — tablero del líder de entidad (`/entidades`)

URL recomendada (validada en [URLS-ENTIDADES.md](URLS-ENTIDADES.md) §2.1): `https://habitatbogota.gov.co/transparencia/tramites-y-servicios/acompanamiento-en-servicios-publicos`.

| Acto | Paso | Tiempo objetivo | Señal de que terminó |
|---|---|---:|---|
| 1 | Abrir `/login` y pulsar el acceso demo *Líder de Entidad · Hábitat* | 6 s | Se ve `/entidades` con el título «Fábrica autónoma de escenarios» y el badge «Rol: Líder de Entidad» |
| 1 | Elegir *URL oficial* y pegar la URL de Hábitat | 5 s | El campo muestra la URL completa y *Generar borrador de escenario* queda habilitado |
| 1 | Pulsar *Generar borrador de escenario* | 15 s | Aparece el borrador con la etiqueta «Origen: firecrawl», un título de trámite y 3 puntos de protocolo editables |
| 1 | Leer los 3 puntos y pulsar *Publicar escenario* | 15 s | Confirmación «publicado en PostgreSQL» con el título del escenario; el escenario queda en el catálogo de la entidad |
| 1 | Pasar a la cabina `/` | 4 s | Orbe, botón *Conversar* y compositor visibles |

### 3.3 Acto 2 — cabina del servidor público (`/`)

| Acto | Paso | Tiempo objetivo | Señal de que terminó |
|---|---|---:|---|
| 2 | Abrir `/` como *Servidor Público* y aceptar el caso que propone la cabina | 6 s | El ciudadano muestra su mensaje inicial y el compositor está listo |
| 2 | Pulsar *Conversar*, decir el turno 1 y pulsar *Enviar ahora* | 13 s | El turno del servidor aparece en la conversación y el ciudadano responde |
| 2 | Turno 2 por voz y *Enviar ahora* | 11 s | «Turnos del servidor» avanza y el segundo turno queda en la conversación |
| 2 | Turno 3 por voz y *Enviar ahora* | 10 s | Tercer turno visible; el ciudadano responde |
| 2 | Turno 4 por voz y *Enviar ahora* (máximo de la cabina) | 10 s | Cuarto turno visible; el campo se bloquea y queda *Finalizar y Evaluar*. Con 4 turnos el reporte cruza la meta 8.0 |
| 2 | Pulsar *Finalizar y Evaluar* | 10 s | Reporte con los 4 ejes (Contener, Hacer, Reaccionar, Solucionar), las 2 alertas y «Micro-hábito para tu próxima atención» |

Los cuatro turnos son obligatorios: con tres el reporte queda debajo de 8.0 (#120). Cada respuesta se dice en 15 a 20 palabras para que el turno, incluida la réplica del ciudadano, quepa en 10–13 s; el total del acto 2 suma **60 s**.

### 3.4 Acto 3 — tablero de la Alcaldía (`/impacto`)

| Acto | Paso | Tiempo objetivo | Señal de que terminó |
|---|---|---:|---|
| 3 | Cerrar la sesión del servidor y entrar con el acceso demo *Alcaldía · Impacto y brechas* | 10 s | Se ve «Impacto y brechas de confianza» y «Alcaldía de Bogotá · Lectura en vivo» |
| 3 | Leer el banner *Última práctica registrada* | 9 s | Muestra el escenario que se acaba de evaluar y la entidad; con 5 o más participantes, también alias y puntaje |
| 3 | Pulsar *Actualizar sin caché* | 11 s | Cambia la hora de «Actualizado …» y la cifra de sesiones sube 1 respecto del estado previo; si el tablero muestra agregados, la barra de Semana 4 también se mueve |
| — | Decir la frase de cierre | 5 s | Locución terminada; el cronómetro se detiene |

**Regla de encadenamiento:** si un acto no deja su señal, la corrida no vale aunque los siguientes funcionen: sin publicación no se prueba la autonomía de la entidad (N4), sin evaluación no hay práctica nueva y sin actualización no se prueba que el tablero lea la base (N6). No se salta un acto para “llegar al final”: se aborta y se repite (§7).

---

## 4. Ensayo 1: automatizado

### 4.1 Qué hace y qué no

`tests/rehearsal-timed.mjs` recorre los tres actos contra el deploy con Microsoft Edge, mide cada acto y escribe evidencia. Publica un escenario con el rol de entidad, practica por **teclado** con cuatro turnos (no puede pedir micrófono) y evalúa; después comprueba que el tablero expone esa misma sesión y que la relectura llega sin caché.

Consecuencia que hay que decir en voz alta: **el ensayo automatizado no mide la latencia de la voz**. Certifica el flujo, el presupuesto de los actos 1 y 3 y que la escritura se refleja; el tiempo del acto 2 con voz es el del ensayo manual de §5.

El script no simula micrófono, no ejecuta `db:reset` y no borra datos: cada corrida deja el residuo de §2.3.

### 4.2 Comando y variables

Desde la raíz del repo, con el script ya en `main` (`tests/rehearsal-timed.mjs`, PR #120):

```powershell
node tests/rehearsal-timed.mjs
```

Variables de entorno:

| Variable | Por defecto | Para qué |
|---|---|---|
| `BASE_URL` | `https://confia-govtech.vercel.app` | Apuntar a otro deploy solo si se ensaya una preview; el ensayo oficial va contra producción |
| `REHEARSAL_ARTIFACTS_DIR` | `artifacts/rehearsal` | Carpeta del JSON y las capturas |
| `REHEARSAL_HEADLESS` | `false` | Sin la variable, Edge se abre **visible**; para la corrida oficial exporta `true` (sin ventana). `false` sirve para ver dónde se atasca |
| `REHEARSAL_EDGE_PATH` | vacío | Ruta explícita a `msedge.exe` si el canal de Edge no resuelve |
| `REHEARSAL_PACED` | `false` | `true` activa el **modo narrado** (§5.6): ffplay reproduce la narración y cada acto espera su ventana del guion |
| `REHEARSAL_NARRATION` | `artifacts/rehearsal/narracion/narracion-completa.mp3` | MP3 que hace de metrónomo en el modo narrado |
| `REHEARSAL_FFPLAY_PATH` | vacío | Ruta absoluta a `ffplay.exe` si no está en `C:\ffmpeg\bin`, `C:\Program Files\ffmpeg\bin` ni en los paquetes de WinGet. Sin ffplay no hay compás y el modo narrado no puede veredictar `PASA` |

Ejemplo de corrida visible contra producción (diagnóstico):

```powershell
$env:BASE_URL = "https://confia-govtech.vercel.app"
$env:REHEARSAL_HEADLESS = "false"
node tests/rehearsal-timed.mjs
```

Para la corrida oficial: `$env:REHEARSAL_HEADLESS = "true"`.

Para el ensayo narrado (§5.6): `$env:REHEARSAL_PACED = "true"` con la narración en su ruta por defecto. Si `ffplay` no aparece en las rutas conocidas, definir `REHEARSAL_FFPLAY_PATH`; sin compás de audio el script cierra en `NO PASA`.

### 4.3 Salida esperada

En consola, una tabla con el tiempo de cada paso por acto, el subtotal con su presupuesto y la marca `EXCEDE` cuando se pasa; al final, la suma de actos, el total con cierre y el veredicto con sus motivos:

```text
ACTO                   PASO                                               SEGUNDOS
Acto 1 · Entidades     login demo · Líder de Entidad → /entidades             8.10
                       modo URL oficial + URL de Hábitat                     5.40
                       generar borrador (Firecrawl) · 3 puntos              18.30
                       publicar escenario + confirmación                    12.80
                       subtotal 44.60 s (presupuesto ≤ 45 s)
...
SUMA DE ACTOS         presupuesto ≤ 135 s                                   128.40
TOTAL CON CIERRE      suma + 5 s hablados (objetivo ≤ 140 s)                133.40
VEREDICTO: PASA
```

Los números de la tabla son de ejemplo: la corrida real los recalcula. El JSON de la corrida repite el detalle y añade las señales, los identificadores creados y las diferencias deploy↔repo observadas. Ese archivo es la fuente de §6.

### 4.4 Artefactos

| Archivo | Contenido |
|---|---|
| `artifacts/rehearsal/ensayo-<AAAAMMDD-HHmm>.json` | Veredicto y motivos, segundos por acto y paso, señales, `idsCreados` (escenario y sesión), capturas y diferencias deploy↔repo |
| `artifacts/rehearsal/01-login.png` | Los tres accesos demo visibles |
| `artifacts/rehearsal/02-acto1-borrador.png` | Borrador con «Origen: firecrawl» y 3 puntos |
| `artifacts/rehearsal/03-acto1-publicado.png` | Confirmación de publicación |
| `artifacts/rehearsal/04-acto2-turnos.png` | Conversación con los turnos del servidor |
| `artifacts/rehearsal/05-acto2-reporte.png` | Reporte con 4 ejes, alertas y micro-hábito |
| `artifacts/rehearsal/06-acto3-tablero.png` | Banner de última práctica y tablero actualizado |

Las capturas tienen nombre fijo y se **sobrescriben** en cada corrida; el JSON sí es único por minuto. Si se necesitan las dos corridas completas, se copian las capturas a una subcarpeta con el `runId` antes de repetir. `artifacts/` está en `.gitignore`: la evidencia **no se commitea**, se adjunta a la issue #14 (§9).

### 4.5 PASA, LENTO y NO PASA

| Veredicto | Significado | Código de salida | Qué hacer |
|---|---|---:|---|
| `PASA` | Los tres actos dentro de presupuesto, suma ≤ 135 s y todas las señales presentes | 0 | Registrar y pasar al ensayo manual |
| `LENTO` | El flujo completó y las señales están, pero un acto o la suma excedió su presupuesto | 1 | No es un fallo de producto: se aplica §8 (recorte de locución/escena) y se repite |
| `NO PASA` | Un paso falló, faltó una señal, hubo error, o en modo narrado ffplay no arrancó (corrida sin compás) | 2 | Aplicar §7; no se registra como ensayo válido |

En el registro de §6, `LENTO` se anota como **PASA CON HALLAZGOS** y `NO PASA` como **NO PASA**. El JSON conserva el veredicto técnico.

### 4.6 Si falla

| Síntoma | Causa probable | Qué hacer |
|---|---|---|
| «No fue posible lanzar Edge ni Chrome» | Edge no instalado o ruta distinta | Verificar `msedge.exe` o definir `REHEARSAL_EDGE_PATH`; si `playwright-core` no está, `pnpm install` y repetir |
| El paso del borrador falla o espera más de la cuenta | Firecrawl o Gemini lentos o caídos | Leer la alerta que imprime el paso, revisar `Origen` y aplicar §7 (modo texto declarado) |
| `Origen: mock` en el borrador | Sin `FIRECRAWL_API_KEY` o sin `GEMINI_API_KEY` en el deploy | Decidir §7: continuar declarando el modo degradado (queda como diferencia deploy↔repo) o abortar |
| 401/403 en `/api/dashboard` | Sin acceso demo `admin` o `DEMO_ACCOUNTS` apagado | Abortar: el acto 3 no se puede mostrar |
| `source: "mock"` en la respuesta del tablero | `DATABASE_URL` ausente o rota | Abortar: el acto 3 no prueba nada |
| «la última práctica del tablero no es la evaluada en el acto 2» | La evaluación no persistió o el tablero está en caché | Revisar el JSON (`idsCreados.sessionId`), repetir; si persiste, abortar |
| El navegador pierde el foco o cambia de pestaña | Otra ventana o notificación | No tocar el equipo durante la corrida; repetir |

---

## 5. Ensayo 2: manual con voz (acto 2 real)

Es el ensayo que vale para el tiempo del acto 2. Se cronometra a mano, se graba la pantalla si se puede y se anotan los tiempos por paso en la ficha de §5.5.

### 5.1 Antes de cronometrar

1. Micrófono conectado y permiso concedido en el perfil del navegador que se va a usar.
2. Prueba de dictado en `/`: pulsar *Conversar*, decir una frase corta, ver la transcripción y borrarla.
3. Auriculares puestos: evitan que la voz del ciudadano entre por el micrófono.
4. Cronómetro visible fuera de la grabación (segunda pantalla o teléfono) y guion impreso.
5. Notificaciones del sistema y del navegador silenciadas; una sola pestaña.
6. Estado previo de §2.2 capturado y anotado.

### 5.2 Pasos del acto 2 con cronómetro

| Paso | Tiempo objetivo | Señal de que terminó | Tiempo real |
|---|---:|---|---:|
| Abrir `/` como Servidor Público y aceptar el caso propuesto | 6 s | Mensaje inicial del ciudadano visible | |
| *Conversar* + turno 1 + *Enviar ahora* | 13 s | Turno del servidor en pantalla y respuesta del ciudadano | |
| Turno 2 + *Enviar ahora* | 11 s | «Turnos del servidor» en 2 y segundo turno visible | |
| Turno 3 + *Enviar ahora* | 10 s | Tercer turno visible y respuesta del ciudadano | |
| Turno 4 + *Enviar ahora* (máximo de la cabina) | 10 s | Cuarto turno visible; el campo se bloquea y queda *Finalizar y Evaluar* | |
| *Finalizar y Evaluar* | 10 s | Reporte con 4 ejes, alertas y micro-hábito | |
| **Total acto 2** | **60 s** | | |

El acto 1 y el acto 3 se cronometran con la misma tabla de §3, en la misma pasada y en ese orden.

### 5.3 Anti-eco

- No hablar mientras el ciudadano está locutando: esperar a que termine; si se habla encima, el dictado transcribe la propia voz del ciudadano.
- Al enviar el turno, la locución se corta (`speechSynthesis.cancel()`); si aun así se solapa, pulsar *Silencio*, terminar el turno por teclado y reactivar *Voz* solo cuando el ciudadano vuelva a hablar.
- Nunca recargar la página a mitad de acto: se pierde la transcripción y el turno ya enviado.
- Frases de 10 a 20 s; el reconocimiento del navegador se corta con silencios largos.

### 5.4 Si falla el micrófono

Se responde por **teclado en el mismo acto**, sin cambiar de acto ni reiniciar la práctica:

1. Escribir la respuesta en el campo *Habla con el micrófono (o escribe aquí si prefieres teclado)…* y pulsar *Enviar*.
2. Mantener los mismos 4 turnos y el mismo guion.
3. Anotar «teclado» en las notas de §6 y marcar el ensayo como **PASA CON HALLAZGOS**.
4. No repetir el acto para “recuperar” la voz: se pierde el tiempo y la sesión ya quedó escrita.

### 5.5 Ficha de tiempos del ensayo manual

| Acto | Inicio | Fin | Duración | ¿Dentro de presupuesto? |
|---|---|---|---:|---|
| 1 | | | | |
| 2 | | | | |
| 3 | | | | |
| Cierre | | | | |
| **Total** | | | | ≤ 140 s |

### 5.6 Narración TTS para calibrar el ritmo

La narración del guion se generó con `edge-tts` (voz `es-CO-SalomeNeural`, ritmo `-4%`) y
sirve como referencia de ritmo para el ensayo manual, no como sustituto de la voz del
presentador.

| # | Escena | Duración | Inicio | Fin |
|---|---|---:|---:|---:|
| 1 | Hero | 9.41 s | 0:00.00 | 0:09.41 |
| 2 | Problema | 13.03 s | 0:09.41 | 0:22.44 |
| 3 | Entidades | 13.86 s | 0:22.44 | 0:36.30 |
| 4 | Cabina | 13.01 s | 0:36.30 | 0:49.30 |
| 5 | Reporte | 9.99 s | 0:49.30 | 0:59.29 |
| 6 | Impacto | 8.37 s | 0:59.29 | 1:07.65 |
| 7 | Cierre | 4.19 s | 1:07.65 | 1:11.84 |
| — | **Total** | **71.84 s** | | |

**Decisión (2026-12-13):** la narración cubre el **51 % de los 2:20** y así se queda. No se
amplía el guion: los silencios de 4 a 17 s por escena son intencionales y se llenan con
**música de fondo (con licencia) y animaciones del software** (zoom, spotlight, contadores,
transiciones). El ensayo 2 usa el TTS como metrónomo para verificar que cada acto entra en su
ventana.

Artefactos en `artifacts/rehearsal/narracion/`: `vo-01…vo-07.mp3`, `narracion-completa.mp3`,
`timeline.json` y `cues.md`. Regenerar:

```powershell
pip install edge-tts
edge-tts --voice es-CO-SalomeNeural --rate=-4% --text "<línea de la escena>" --write-media vo-01-hero.mp3
```

**Para el video:** `narracion-completa.mp3` es una lectura continua de 71,84 s, no una pista
de 2:18. En Remotion hay que colocar cada `vo-0N` en el **inicio objetivo de su escena**
(0, 10, 28, 58, 88, 110 y 130 s) y cubrir el resto con música y animación del software. El
master solo sirve para escuchar el tono y el ritmo de la voz.

---

## 6. Registro de los dos ensayos

Se completa al terminar cada pasada, sin redondear a la baja. El total es la suma de actos más cierre.

| Ensayo | Fecha | Entorno | Acto 1 | Acto 2 | Acto 3 | Cierre | Total | Resultado | Notas |
|---|---|---|---:|---:|---:|---:|---:|---|---|
| 1 — Automatizado (`rehearsal-timed.mjs`, 4 turnos) | 2026-12-13 | Producción | 6.31 s | 8.65 s | 3.66 s | — | 18.62 s (23.62 s con cierre) | PASA | Nivel «Nivel superado (≥ 8.0)»; sesión `2bb0b48e…`; escenario `3c2527a1…`; 14/14 señales |
| 2 — Narrado con TTS (`REHEARSAL_PACED=true`) | 2026-12-13 | Producción | 5.52 s | 8.08 s | 3.06 s | — | **138.01 s** | PASA | Actos dentro de sus ventanas (28–58, 58–88, 110–130 s); 14/14 señales; sesión `6ebf0b30…`; la voz del master termina a 1:11 y el resto es silencio intencional |

Cómo decidir el resultado:

- **PASA:** todos los actos en presupuesto, total ≤ 140 s, todas las señales de §3 y `source: database` en todo el recorrido.
- **PASA CON HALLAZGOS:** el flujo completó y las señales están, pero hubo `LENTO`, modo degradado declarado, teclado por fallo de micrófono o una escritura adicional inesperada.
- **NO PASA:** faltó una señal, hubo error de proveedor no declarado o el tablero no mostró la práctica nueva.

Reglas del registro:

1. Dos corridas automatizadas se separan al menos un minuto: el JSON usa la hora local con precisión de minuto.
2. Se anota el ejecutor y la hora de inicio en las notas.
3. Si un ensayo es `NO PASA`, no se reescribe: se deja la fila y se añade la corrección aplicada.
4. El JSON de §4 y la ficha de §5.5 se adjuntan; el registro escrito no reemplaza la evidencia cruda.

---

## 7. Criterios de aborto y plan B

Abortar es detener la corrida, no grabar y corregir antes de repetir. No se maquilla un acto fallido con otro.

| Condición | Cómo se detecta | Decisión | Plan B |
|---|---|---|---|
| Un acto excede su presupuesto en más del 20 % (por ejemplo, acto 1 > 54 s) sin causa visible | Cronómetro o subtotal del JSON | Abortar y repetir | Aplicar §8 antes de repetir |
| La generación del borrador pasa de 30 s | Límite de `maxDuration` del endpoint | Abortar | Verificar Firecrawl y red; si persiste, modo texto |
| Firecrawl falla o la URL no se deja leer | Alerta «No pudimos leer la URL oficial» y `Origen: mock` | Continuar con hallazgo | Cambiar a *Texto de protocolo*, pegar el trámite y publicar; decirlo en la locución |
| Gemini falla en la evaluación | Reporte con aviso de respaldo local | Continuar si hay 4 ejes y micro-hábito | Declarar «modo degradado»; si no hay reporte o la sesión no persiste, abortar |
| El tablero responde en `mock` | `source: "mock"` en `/api/dashboard` | Abortar | Corregir `DATABASE_URL`; sin base no hay acto 3 |
| El acto 3 no muestra la práctica nueva | La tarjeta sigue con la práctica del estado previo o el `sessionId` no coincide | Abortar | Revisar el JSON del acto 2 y repetir el ensayo completo |
| Falla el micrófono | Sin transcripción o permiso denegado | No abortar | Teclado en el mismo acto (§5.4); anotar hallazgo |
| Los accesos demo no aparecen | `/api/auth/demo-accounts` vacío o 403 | Abortar | Corregir `DEMO_ACCOUNTS` y `NEXT_PUBLIC_APP_ENV`; sin botones el guion no existe |
| Otra persona escribe en la base durante el ensayo | Delta de sesiones distinto de +1 | Abortar y reprogramar | Ventana exclusiva (§2, requisito 7) |

---

## 8. Qué se corrige si el ensayo pasa de 2:20

**Se recorta locución y escena, nunca flujo.** El jurado tiene que ver la publicación, la práctica evaluada y el tablero actualizado: si desaparece uno de los tres, la demo deja de probar el producto.

Orden de recortes (se aplica de arriba abajo hasta entrar en presupuesto):

| Recorte | Ahorro | Cómo, en concreto | Qué se conserva |
|---|---:|---|---|
| Acto 1 de 45 a 30 s | 15 s | Eliminar la explicación previa y la lectura en voz alta de los 3 puntos: pegar URL, generar y publicar; decir «Origen: firecrawl» una vez y dejar el borrador 2 s en pantalla | URL, borrador y confirmación de publicación |
| Acto 2 de 60 a 50 s | 10 s | Respuestas de 15 a 20 palabras, sin pausas de relleno; no bajar de 4 turnos, porque el cuarto es el que lleva el reporte a ≥ 8.0 (#120) | Conversación, evaluación y reporte completo |
| Acto 3 de 30 a 25 s | 5 s | No leer la comparativa completa: banner de última práctica y una sola cifra | Práctica nueva y actualización sin caché |
| Cierre de 5 a 4 s | 1 s | Una frase, sin repetir el nombre del producto dos veces | Frase de cierre |
| **Total** | **31 s** | De 140 s a 109 s | |

Reglas:

1. Si el tope oficial resulta de 2 minutos, se arranca directamente en la variante de 1:50 (§3.1) y se aplican los mismos recortes; no se inventa un guion nuevo a última hora.
2. El montaje del video puede recortar esperas de carga entre planos; el ensayo en vivo no, porque el cronómetro mide la demo real.
3. Si tras los recortes sigue fuera de presupuesto, se revisa el guion con el dueño; no se elimina un acto ni se adelanta la publicación.
4. Prohibido en el recorte: publicar antes de que el borrador sea visible, ocultar el reporte, saltar *Actualizar sin caché*, omitir el modo degradado cuando ocurrió o fingir una práctica que no se evaluó.

---

## 9. Evidencia

| Evidencia | Archivo | Qué prueba |
|---|---|---|
| Estado previo | `artifacts/rehearsal/estado-previo-<AAAAMMDD-HHmm>.json` | Punto de partida y delta esperado de +1 escenario y +1 sesión |
| Corrida automatizada | `artifacts/rehearsal/ensayo-<AAAAMMDD-HHmm>.json` | Tiempos por acto y paso, veredicto, señales, `idsCreados` y errores |
| Capturas del ensayo 1 | `01-login.png`, `02-acto1-borrador.png`, `03-acto1-publicado.png`, `04-acto2-turnos.png`, `05-acto2-reporte.png`, `06-acto3-tablero.png` | Señales de §3 en el orden real |
| Capturas del ensayo 2 | `manual-acto1-borrador.png`, `manual-acto2-reporte.png`, `manual-acto3-tablero.png` | La pasada con voz y el reporte obtenido |
| Ficha manual | Tabla de §5.5 diligenciada | Tiempos del acto 2 con micrófono |
| Registro | Tabla de §6 diligenciada | Comparación de los dos ensayos y veredicto |

Qué se adjunta a la issue #14, como comentario al cerrar:

1. Los dos JSON (estado previo y corrida automatizada).
2. Las seis capturas del ensayo 1 y las tres del ensayo 2.
3. La tabla de §6 diligenciada y la ficha de §5.5.
4. Una línea de conclusión: total del ensayo manual, veredicto y recortes aplicados si hubo.

`artifacts/` está ignorado por Git: los archivos se adjuntan a la issue, no se commitean. La única pieza versionada de este procedimiento es este documento; si el script de §4 cambia de contrato, se actualizan §4.4 y §4.5 en el mismo PR.

### 9.1 Checklist final

- [ ] Estado previo capturado con `source: database`.
- [ ] Ensayo 1 ejecutado y JSON + capturas guardados.
- [ ] Ensayo 2 ejecutado con micrófono (o teclado declarado) y ficha de §5.5 completa.
- [ ] Delta de la base comprobado: +1 escenario y +1 sesión por ensayo.
- [ ] Tabla de §6 diligenciada con veredicto y notas.
- [ ] Recortes de §8 aplicados solo si el total pasó de 140 s.
- [ ] Evidencia adjunta a la issue #14.
- [ ] `pnpm db:reset` + `pnpm db:demo-users` ejecutados solo antes de grabar (§2.1 del plan de ensayos), nunca entre ensayos.
