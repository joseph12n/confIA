# Modelo de Costos y Factibilidad Financiera para Validación Jurídica — ConfIA

**Propósito:** Documento financiero independiente y auditable para el **ente jurídico y presupuestal evaluador** (Secretaría General de la Alcaldía Mayor de Bogotá / GovTech Hackathon 2026). Reconcilia la estimación inicial de infraestructura ([`COSTOS-PROYECTO.md`](COSTOS-PROYECTO.md), PR #149) con la evidencia oficial de demanda ([`CONTEXTO-MAESTRO.md`](CONTEXTO-MAESTRO.md)), el motor conversacional actual de **hasta 10 iteraciones con cierre dinámico inteligente** (`MAX_SERVER_TURNS = 10`, PR #161), las obligaciones de **Ley 1581 de 2012** y los escenarios de contratación pública colombiana.

**Fuentes verificadas:**
- Demanda y brechas oficiales: [`docs/CONTEXTO-MAESTRO.md`](CONTEXTO-MAESTRO.md) §2–§3 (5.773 servidores entrenados, 18.289 asistencias, 116 talleres/sesiones distintas, 886 servidores con 2 sesiones).
- Contratos y modelos en código real: [`src/lib/schemas.ts`](../src/lib/schemas.ts), [`src/lib/ai/gemini-client.ts`](../src/lib/ai/gemini-client.ts), [`src/lib/ai/tts.ts`](../src/lib/ai/tts.ts), [`docker-compose.yml`](../docker-compose.yml), [`Dockerfile`](../Dockerfile).
- Referencia base de tarifas e infraestructura: [`docs/COSTOS-PROYECTO.md`](COSTOS-PROYECTO.md) (PR #149, corte 2026-12-13).
- **Tasa de cambio de referencia:** `1 USD = 3.536,96 COP` (conservada de `COSTOS-PROYECTO.md` para comparabilidad directa; todo contrato en pesos debe indexarse a la TRM vigente en la fecha de estudio de mercado).

---

## 1. Resumen Ejecutivo para el Ente Jurídico Evaluador

1. **Costo unitario marginal real extremadamente bajo:** bajo el nuevo motor de 1–10 turnos con cierre dinámico inteligente (promedio ponderado ~4,7 turnos), el costo variable de API de IA por práctica es de **USD 0,0263 (COP 93)** con voz neuronal del servidor + cámara en vivo, y baja a **USD 0,0048 (COP 17)** en modalidad sin cámara y con síntesis Web Speech nativa del navegador.
2. **Licenciamiento de software = USD 0:** todo el núcleo técnico (`Next.js 15`, `React 19`, `PostgreSQL 16`, `Docker`, `Node.js`) es software libre/open-source sin licencias por usuario ni costos ocultos de vendor lock-in.
3. **Privacidad por diseño = cero costo de almacenamiento multimedia y mitigación sancionatoria (Ley 1581):** no se almacenan cédulas en texto claro (`HMAC-SHA256`), correos, teléfonos, audio ni video. El almacenamiento requerido en PostgreSQL se reduce a texto JSON y puntajes numéricos (caben en un disco único `P10` de 128 GB durante años).
4. **Costo mensual operativo por fase (sin costo marginal de nómina interna vs. contratación externa):**
   - **Piloto realista (3 entidades priorizadas, 1.500 prácticas/mes):** entre **USD 115/mes (COP 407 mil)** con equipo TI interno y **USD 367/mes (COP 1,30 M)** con 14 h/mes de soporte externo a tarifa de mercado (**USD 18/h**). Costo por práctica: **COP 271 – COP 866**.
   - **Producción Distrital (15.000 prácticas/mes, ~5.000 servidores × 3/mes):** entre **USD 633/mes (COP 2,24 M)** con equipo TI interno y **USD 1.353/mes (COP 4,79 M)** con soporte externo estabilizado (40 h/mes a **USD 18/h**). Costo por práctica: **COP 149 – COP 319**.
5. **TCO Año 1 (6 meses piloto + 6 meses producción, con inversión inicial de despliegue):**
   - Con equipo TI interno de la Secretaría General: **USD 4.709 (COP 16,66 M)**.
   - Base comparable PR #149 (mantenimiento a USD 5/h): **USD 9.028 (COP 31,93 M)**.
   - Escenario conservador SECOP II (soporte externo a USD 18/h: 14 h/mes piloto + 40 h/mes producción): **USD 10.540 (COP 37,28 M)**.

---

## 2. Reconciliación con `docs/COSTOS-PROYECTO.md` (PR #149)

La revisión técnica del documento [`docs/COSTOS-PROYECTO.md`](COSTOS-PROYECTO.md) (PR #149) confirmó la solidez de su inventario de precios Azure/Firecrawl/OpenRouter, pero identificó **tres supuestos críticos** que deben corregirse antes de presentar el modelo ante un ente jurídico evaluador:

| Aspecto | Supuesto en PR #149 (`COSTOS-PROYECTO.md`) | Hallazgo técnico / evidencia oficial | Ajuste aplicado en este Modelo Evaluador |
|---|---|---|---|
| **1. Volumen del piloto** | `116` sesiones al año (~10/mes) → costo unitario artificial de **USD 15,09/sesión (COP 53.372)**. | En [`CONTEXTO-MAESTRO.md`](CONTEXTO-MAESTRO.md) §2.1, `116` es la cantidad de **talleres/sesiones distintas** dictadas, no prácticas individuales; hubo **18.289 asistencias** de **5.773 servidores**. Un piloto en las 3 entidades priorizadas (Red CADE, Alcaldías Locales, Hábitat) con 500 servidores practicando 3 veces/mes equivale a **1.500 prácticas/mes** (`18.000/año`). | Se modela el piloto a **1.500 prácticas/mes**, lo que reduce el costo unitario real de **COP 53.372** a **COP 271–866/práctica** (~122× más eficiente). |
| **2. Duración fija vs. 10 turnos con cierre dinámico** | Calculado sobre **4 turnos fijos** (`USD 0,0230/sesión`). | Desde el **PR #161** (`MAX_SERVER_TURNS = 10`), las sesiones permiten **1 a 10 turnos** con cierre anticipado inteligente (abandono desde turno 1 por agresión; solución desde turno 2 con P2.9). | Se modelan **3 perfiles de conversación** (temprana 2,5 t · estándar 4,5 t · compleja 8,5 t → **4,7 turnos ponderados = USD 0,0263**) y el **techo máximo de 10 turnos (USD 0,0538)** para dimensionar presupuesto techo. |
| **3. Tarifa de mantenimiento (`USD 5/h`)** | Única tarifa de **USD 5/h (COP 17.685/h)** y `130 h/mes` en producción (51 % del TCO). | Para contratación pública (SECOP II) en Colombia, `USD 5/h` está por debajo del salario mínimo profesional con carga prestacional/administrativa; por otro lado, si opera con planta TI de la Secretaría General no hay gasto marginal por hora. | Se presentan **3 escenarios explícitos**: **(A) Operación TI interna** (`USD 0` marginal), **(B) Referencia PR #149** (`USD 5/h`) y **(C) Contratación mercado / SECOP II** (`USD 18/h ≈ COP 63.665/h` todo incluido). |

---

## 3. Inventario de Modelos de IA y Costo Unitario por Práctica (1–10 Turnos)

### 3.1 Tarifas de referencia por millón de tokens

| Función en ConfIA | Modelo configurado en código | Entrada (USD / 1M) | Salida (USD / 1M) | Fuente y estado de verificación |
|---|---|---:|---:|---|
| Ciudadano (`/api/chat`), Evaluador + Coach (`/api/evaluate`), Generador (`/api/scenarios/generate`), Cámara (`/api/voice/gesture`), Transcripción (`/api/voice/transcribe`) | `gemini-3.5-flash-lite` (`src/lib/ai/gemini-client.ts`) | **0,30** | **2,50** | Referencia proveedor Google en OpenRouter (dic-2026). Confirmar en `ai.google.dev/gemini-api/docs/pricing` previo a contratación. |
| Voz neuronal del ciudadano — principal (`/api/voice/tts`) | `gemini-3.8-flash-lite-tts` (`src/lib/ai/tts.ts`) | **0,50** | **6,00** (audio) | Referencia OpenRouter (dic-2026). |
| Voz neuronal del ciudadano — respaldo (`/api/voice/tts`) | `gemini-3.1-flash-tts-preview` (`src/lib/ai/tts.ts`) | 1,00 | 20,00 (audio) | Referencia OpenRouter (dic-2026); solo se invoca ante fallo del primario. |
| Extracción de protocolos desde URL oficial | `Firecrawl v2 /scrape` (`src/lib/ai/firecrawl.ts`) | Incluido en plan | Incluido en plan | Página oficial Firecrawl: Free (500 pág.), Hobby (**USD 16/mes**, 5.000 pág.), Standard (**USD 83/mes**, 100.000 créditos). |

**Base de consumo por unidad (constantes calibradas de `COSTOS-PROYECTO.md`):**
- **1 turno de chat (`/api/chat`):** ~1.000 tokens entrada + ~150 tokens salida = **USD 0,000675**.
- **Evaluación + Coach (`/api/evaluate`, fijo 1 vez/sesión):** ~2.750 tokens entrada + ~310 tokens salida = **USD 0,001600**.
- **1 lectura de cámara (`/api/voice/gesture`, cada ~10 s):** ~1.200 tokens entrada + ~120 tokens salida = **USD 0,000660/cuadro**.
- **1 locución TTS servidor (`/api/voice/tts`):** ~150 tokens texto + ~400 tokens audio = **USD 0,002475/turno**.
- **Transcripción fallback (`/api/voice/transcribe`, cuando no se usa Web Speech):** ~**USD 0,000225/turno**.

### 3.2 Impacto del Cierre Dinámico Inteligente (1 a 10 turnos)

Gracias al cierre anticipado implementado en el **PR #161**:
- Si el servidor atiende con empatía, claridad y confirmación P2.9, el ciudadano cierra desde el **turno 2+**.
- Si el servidor incurre en agresión verbal, discriminación o mal trato reiterado, el ciudadano desiste desde el **turno 1–2** y corta la sesión inmediatamente, evitando desperdiciar turnos y tokens.

| Perfil de sesión | Turnos prom. (cuadros cámara) | Chat + Eval (USD) | Con Voz Servidor + Cámara (USD / COP) | Solo Texto / Web Speech sin Cámara (USD / COP) | Peso en mezcla realista |
|---|---:|---:|---:|---:|---:|
| **Cierre temprano** (abandono 1–2 t o solución ágil 2–3 t) | 2,5 (~7 cuadros) | 0,0033 | **0,0147** (COP 52) | **0,0033** (COP 12) | 30 % |
| **Sesión estándar** (resolución guiada) | 4,5 (~13 cuadros) | 0,0046 | **0,0254** (COP 90) | **0,0046** (COP 16) | 50 % |
| **Sesión compleja** (desescalamiento profundo) | 8,5 (~24 cuadros) | 0,0073 | **0,0461** (COP 163) | **0,0073** (COP 26) | 20 % |
| **Promedio ponderado esperado** | **4,7 turnos** | **0,0048** | **0,0263** (**COP 93**) | **0,0048** (**COP 17**) | **100 %** |
| **Techo máximo contractual (10 turnos)** | 10,0 (~28 cuadros) | 0,0084 | **0,0538** (COP 190) | **0,0084** (COP 30) | Cota superior |

> **Ahorro demostrado por cierre dinámico:** una sesión fija de 10 turnos sin cierre temprano costaría **USD 0,0538**. Con el cierre inteligente (promedio 4,7 turnos = **USD 0,0263**), ConfIA reduce el gasto variable de IA en **51 %** sin sacrificar profundidad en casos difíciles.

### 3.3 Variantes por modalidad de acceso (por sesión promedio de 4,7 turnos)

| Modalidad operativa | USD / sesión | COP / sesión | Cuándo usarla |
|---|---:|---:|---|
| Completa (Voz TTS Gemini + Cámara en vivo + Transcripción fallback) | **0,0263** | **93** | Entrenamiento integral en ventanilla presencial / kioscos con cámara. |
| Sin cámara (Voz TTS Gemini, Web Speech/teclado) | **0,0165** | **58** | Equipos de cómputo sin cámara o canales telefónicos/virtuales. |
| Sin voz de servidor (Web Speech `es-CO` navegador + Cámara) | **0,0146** | **52** | Reducción de costo TTS manteniendo evaluación no verbal. |
| Mínima accesible (Teclado / Web Speech, sin cámara) | **0,0048** | **17** | Modo de máxima austeridad o contención ante picos de demanda. |

---

## 4. Estructura de Costos por Fase y Escenarios de Operación

### 4.1 Fase A — Demo / Evaluación Hackathon (Vercel + Neon)
- **Infraestructura mensual:** Vercel Pro (**USD 20**) + Neon Launch (**USD 15**) + Firecrawl Free (**USD 0**) = **USD 35,00/mes (COP 123.794)**. *(Nota jurídica: Vercel Hobby prohíbe uso institucional/comercial; para demo temporal se usa entorno controlado).*

### 4.2 Fase B — Piloto Institucional en Azure (3 Entidades Priorizadas · 1.500 sesiones/mes)
Despliegue soberano con [`Dockerfile`](../Dockerfile) + [`docker-compose.yml`](../docker-compose.yml) y **PostgreSQL 16** (`postgres:16-alpine`, licencia libre = USD 0) dentro de la VM en Azure:

| Rubro | Detalle técnico | USD / mes | COP / mes |
|---|---|---:|---:|
| Cómputo Azure (VM) | `Standard_B2s` (2 vCPU, 4 GB) pago por uso (`eastus`) *(alternativa holgada `B2ms` 8 GB: +USD 30,37/mes)* | 30,37 | 107.408 |
| Almacenamiento | Disco administrado `P10` (128 GB, LRS) | 20,62 | 72.932 |
| Red | IP pública estática Standard | 3,65 | 12.910 |
| Extracción URLs | Firecrawl Hobby (5.000 páginas/mes) | 16,00 | 56.591 |
| Respaldos y dominio | Provisión estimada *(por cotizar con proveedor/DTI)* | 5,00 | 17.685 |
| **Subtotal infraestructura** | | **75,64** | **267.526** |
| **API de IA (1.500 prácticas/mes)** | Promedio ponderado `USD 0,0263/práctica` *(techo 10t: USD 80,70; modo mínimo: USD 7,20)* | **39,45** | **139.533** |
| **Subtotal operación sin nómina** | **Infraestructura + IA** | **115,09** | **407.059** |

**Comparativa mensual del Piloto según modelo de mantenimiento (14 h/mes):**

| Escenario de soporte | Mantenimiento / mes (USD) | Total Piloto / mes (USD) | Total Piloto / mes (COP) | Costo por práctica (COP) |
|---|---:|---:|---:|---:|
| **A. Equipo TI interno Secretaría General** | 0,00 *(nómina)* | **115,09** | **407.059** | **271** |
| **B. Base comparativa PR #149 (USD 5/h)** | 70,00 | **185,09** | **654.646** | **436** |
| **C. Contratación externa / SECOP II (USD 18/h)** | 252,00 | **367,09** | **1.298.383** | **866** |

### 4.3 Fase C — Producción Distrital (15.000 sesiones/mes · ~5.000 servidores × 3/mes)

| Rubro | Detalle técnico | USD / mes | COP / mes |
|---|---|---:|---:|
| Cómputo Azure (VM) | `Standard_B4ms` (4 vCPU, 16 GB) pago por uso (`eastus`) | 121,18 | 428.609 |
| Almacenamiento | Disco administrado `P10` (128 GB, LRS) | 20,62 | 72.932 |
| Red | IP pública estática Standard | 3,65 | 12.910 |
| Extracción URLs | Firecrawl Standard (100.000 créditos/mes) | 83,00 | 293.568 |
| Respaldos y dominio | Provisión estimada *(por cotizar formalmente)* | 10,00 | 35.370 |
| **Subtotal infraestructura** | | **238,45** | **843.389** |
| **API de IA (15.000 prácticas/mes)** | Promedio ponderado `USD 0,0263/práctica` *(techo 10t: USD 807,00; modo mínimo: USD 72,00)* | **394,50** | **1.395.331** |
| **Subtotal operación sin nómina** | **Infraestructura + IA** | **632,95** | **2.238.719** |

**Comparativa mensual de Producción según modelo de mantenimiento:**

| Escenario de soporte | Horas / mes | Tarifa (USD/h) | Mant. / mes (USD) | Total / mes (USD) | Total / mes (COP) | Costo / práctica |
|---|---:|---:|---:|---:|---:|---:|
| **A. Equipo TI interno Secretaría General** | 40 | 0 | 0,00 | **632,95** | **2.238.719** | **COP 149** |
| **B. Base comparativa PR #149** | 130 | 5 | 650,00 | **1.282,95** | **4.537.743** | **COP 302** |
| **C1. SECOP II soporte estabilizado** | 40 | 18 | 720,00 | **1.352,95** | **4.785.330** | **COP 319** |
| **C2. SECOP II dedicación alta** | 130 | 18 | 2.340,00 | **2.972,95** | **10.515.205** | **COP 701** |

### 4.4 Proyección de Costo Total de Propiedad (TCO) — Año 1 (6 meses piloto + 6 meses producción) y 3 Años

Incluye inversión inicial de puesta en marcha (32–56 h de alistamiento Docker, CI/CD, seguridad y capacitación; rango **USD 220** a USD 5/h o **USD 792** a USD 18/h; **USD 0** adicional con equipo interno):

| Escenario | Inversión inicial (USD) | Piloto 6m (USD) | Prod. 6m (USD) | **Total Año 1 (USD / COP)** | **TCO 3 Años (USD / COP)** |
|---|---:|---:|---:|---:|---:|
| **A. Operación TI interna** | 0 | 691 | 3.798 | **4.488** (COP 15,87 M) | **19.679** (COP 69,60 M) |
| **B. Base PR #149 (USD 5/h)** | 220 | 1.111 | 7.698 | **9.028** (COP 31,93 M) | **39.819** (COP 140,84 M) |
| **C1. SECOP II estabilizado (USD 18/h, 14h→40h)** | 792 | 2.203 | 8.118 | **11.112** (COP 39,30 M) | **43.583** (COP 154,15 M) |
| **C2. SECOP II dedicación alta (USD 18/h, 14h→130h)** | 792 | 2.203 | 17.838 | **20.832** (COP 73,68 M) | **92.183** (COP 326,05 M) |

---

## 5. Matriz de Cumplimiento Jurídico, Riesgos Presupuestales y Controles de Gasto

Esta sección resume los puntos verificables por el **ente jurídico evaluador** en contratación pública y protección de datos:

| Eje jurídico / técnico | Evidencia en el sistema | Impacto económico y de cumplimiento |
|---|---|---|
| **Ley 1581 de 2012 (Protección de Datos)** | El documento entra solo por `/api/auth/*` y se guarda únicamente como hash irreversible `HMAC-SHA256` (`document_hash` + `AUTH_PEPPER`) y contraseña `scrypt`. Nunca se almacenan documentos en texto claro, correos, teléfonos, audio ni video. | **Riesgo PII mínimo** y **USD 0 en almacenamiento multimedia** (S3/Blob Storage innecesario). |
| **Directiva 010 de 2025 (Manual v3) y Alcance (N11)** | La rúbrica evalúa los 4 ejes (*Contener, Hacer, Reaccionar, Solucionar*) y el criterio P2.9. No emite certificaciones oficiales ni se utiliza para decisiones disciplinarias o laborales. | Evita contingencias laborales al definirse estrictamente como **herramienta formativa de práctica simulada**. |
| **Licenciamiento y Propiedad Intelectual** | Stack open-source (`Next.js`, `React`, `PostgreSQL 16`, `pg`, `Zod`, `Docker`) sin licencias comerciales por asiento. Portabilidad directa a nube institucional (Azure/AKS o Acuerdo Marco de Nube Pública de Colombia Compra Eficiente). | **USD 0 en licencias** y ausencia de dependencia de un proveedor propietario de plataforma. |
| **Control de Techo de Gasto en IA (Budget Guardrails)** | 1) Cierre dinámico inteligente (corta sesiones agresivas desde turno 1 y exitosas desde turno 2, ahorrando ~51 % vs. 10 turnos fijos).<br>2) Degradación limpia: si se alcanza la cuota o falla Gemini, la cabina continúa con `Web Speech es-CO` y rúbrica heurística local (`USD 0`).<br>3) **Acción técnica obligatoria pre-piloto:** migrar `GEMINI_TOKEN_BUDGET=50000` de memoria de proceso (`gemini-client.ts`) a contador persistente en PostgreSQL por día/entidad para evitar bloqueos prematuros o desbordamiento en múltiples workers. | Garantiza **techo presupuestal predecible** (imposible exceder el tope de facturación asignado por entidad/mes). |
| **Ajustes técnicos recomendados antes de piloto** | 1) Declarar `export const maxDuration = 30` en `/api/chat` (hoy ausente) y acotar timeouts combinados en `/api/scenarios/generate` (Firecrawl 8 s + Gemini 10 s × 2 <= 28 s).<br>2) Evaluar `Standard_B2ms` (8 GB, +USD 30,37/mes) si en el piloto la VM `B2s` (4 GB) presenta presión de memoria con Next.js + PostgreSQL juntos.<br>3) Usar región `Brazil South` o `eastus` con reservas de 1 año en producción (descuentos típicos de 25–40 % sobre pago por uso, por cotizar en Acuerdo Marco). | Evita errores `504` con consumo cobrado y asegura estabilidad operativa bajo concurrencia. |
| **Partidas excluidas / por definir en estudio de mercado** | 1) **Impuestos locales y retenciones** (IVA sobre servicios digitales / nube desde el exterior y estampillas distritales según modalidad contractual).<br>2) **Tráfico de salida (egress) de Azure** (bajo en ConfIA al no servir video ni audio guardado, pero debe estimarse en cotización oficial Azure).<br>3) **Dominio `.gov.co` y certificados TLS** (usualmente cubiertos bajo el dominio maestro de la Alcaldía Mayor de Bogotá).<br>4) **Confirmación oficial de tarifas Google Gemini** en `ai.google.dev/gemini-api/docs/pricing` y facturación vía Google Cloud Vertex AI / Acuerdo Marco si lo exige tesorería. | Transparencia total para que el estudio previo de contratación no omita rubros tributarios ni administrativos. |

---

## 6. Retorno de Valor Institucional (Justificación de Inversión Pública)

Con base exclusivamente en cifras oficiales de [`docs/CONTEXTO-MAESTRO.md`](CONTEXTO-MAESTRO.md):

1. **Efecto multiplicador sobre la certificación existente:** en 2026 hay **886 servidores con 2 sesiones** (a 1 sola sesión del umbral de 3+ sesiones). Convertir ese grupo aumenta las certificaciones en **~+55 %** (`1.621` → `~2.507`).
2. **Cierre de brechas del servicio ciudadano:** ataca directamente los déficits medidos en encuestas **SEP 2026** (canal virtual con **69,5 %** de consultas resueltas y **69,4 %** en lenguaje claro) y auditoría **FT-177** (**65–72 %** en confirmación de claridad P2.9).
3. **Eficiencia presupuestal:** en operación distrital (15.000 prácticas/mes), cada micro-práctica entrenada con retroalimentación personalizada cuesta entre **COP 149 y COP 319** (equivalente a menos del 1 % del costo unitario estimado por taller tradicional presencial cuando se prorratea logística, instructor y desplazamiento).
