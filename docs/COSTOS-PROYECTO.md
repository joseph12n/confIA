# Costos de ConfIA: infraestructura, API de IA y mantenimiento

**Dueño:** Joseph (@joseph12n). Asignación explícita sobre el valor por defecto de `docs/**` → supervisor, por tratarse de un artefacto de presupuesto y coordinación.

**Issue:** #150

**Rama:** `docs/costos-proyecto`

**Fecha:** 2026-12-13

**Documentos base:** [AGENTS.md](../AGENTS.md) §2 (stack y base de datos), [CONTEXTO-MAESTRO.md](CONTEXTO-MAESTRO.md) (volumen del seguimiento 2026), [`docker-compose.yml`](../docker-compose.yml), [`Dockerfile`](../Dockerfile).

> Documento de trabajo. **Cifras en USD como moneda principal, con COP al lado.**
> **Tasa de cambio: 3.536,96 COP/USD** (tasa indicada por el usuario).
> **Precios verificados (a dic-2026):**
> - Azure (VM, disco administrado, IP pública): API oficial de precios de Azure, región eastus, pago por uso.
> - Gemini: precios publicados en OpenRouter (proveedor Google), no en la página oficial de Google, que redirige a login.
> - Firecrawl: página oficial de precios.
> - Neon: página oficial de precios.
> - Vercel: página oficial de precios.
>
> **No verificados:** respaldos, dominio y tráfico de salida de Azure.

## Resumen ejecutivo: costo global del proyecto

Cifra principal del año 1, con **6 meses de piloto y 6 meses de producción**:

| Concepto | USD | COP |
|---|---:|---:|
| Inversión inicial (Docker + puesta en marcha) | 160–280 | 0,57–0,99 M |
| Piloto, 6 meses (VM `B2s`, 14 h/mes) | 875 | 3,10 M |
| Producción, 6 meses (VM `B4ms`, 15.000 sesiones/mes) | 7.401 | 26,18 M |
| **Total año 1** | **8.436–8.556** | **29,84–30,26 M** |

**≈ USD 8.500 (COP ~30 M) para el primer año.**

Distribución del gasto en ese año:

| Componente | USD | COP | % |
|---|---:|---:|---:|
| Mantenimiento | 4.320 | 15,28 M | 51 % |
| API de IA | 2.071 | 7,33 M | 24 % |
| Infraestructura | 1.885 | 6,66 M | 22 % |
| Inversión inicial | 220 | 0,78 M | 3 % |

En el piloto la API de IA es despreciable (~0,1 % del gasto), pero en producción a 15.000 sesiones/mes pasa a ser el 24 %. Es el componente que más escala con el uso.

## Supuestos

| Concepto | Valor | Fuente |
|---|---|---|
| Sesiones de práctica (piloto) | 116/año ≈ 10/mes | Dato oficial del seguimiento 2026 (`docs/CONTEXTO-MAESTRO.md`), confirmado por el usuario como total anual |
| Producción (sesiones) | ~15.000/mes | Supuesto de escalamiento |
| Tarifa de mantenimiento | **USD 5/h** | Indicada por el usuario. Todo el cálculo escala linealmente con esta tarifa. |
| Horas de mantenimiento (piloto) | 14 h/mes | Juicio, no medición |
| Horas de mantenimiento (producción) | 130 h/mes | Juicio, no medición |
| Tasa de cambio | 3.536,96 COP/USD | Indicada por el usuario |
| VM del piloto | `Standard_B2s` (2 vCPU, 4 GB) | Indicada por el usuario |
| VM de producción | `Standard_B4ms` (4 vCPU, 16 GB) | Recomendación para 15.000 sesiones/mes |
| Despliegue | Dockerfile + docker-compose en una VM de Azure | Indicado por el usuario. El repo ya tiene `Dockerfile` y `docker-compose.yml`. |
| Base de datos | **PostgreSQL 16** (`postgres:16-alpine`) como contenedor en la misma VM, volumen `confia_pgdata`, esquema en `db/schema.sql` | `docker-compose.yml`, `db/schema.sql` |
| Migración de dependencias mayores | Diferida, fuera del año 1 | Indicado por el usuario |

## 1. Modelos de Gemini y precios vigentes

| Función | Modelo | Entrada USD/1M | Salida USD/1M |
|---|---|---|---:|
| Ciudadano (chat), evaluador, coach, generador, gestos de cámara, transcripción | `gemini-3.5-flash-lite` | **0,30** | **2,50** |
| Voz del ciudadano (TTS, principal) | `gemini-3.8-flash-lite-tts` | **0,50** | **6,00** (salida = audio) |
| Voz del ciudadano (TTS, respaldo) | `gemini-3.1-flash-tts-preview` | 1,00 | 20,00 |

Fuentes: [OpenRouter, gemini-3.5-flash-lite](https://openrouter.ai/google/gemini-3.5-flash-lite), [OpenRouter, gemini-3.8-flash-lite-tts](https://openrouter.ai/google/gemini-3.8-flash-lite-tts), [OpenRouter, gemini-3.1-flash-tts-preview](https://openrouter.ai/google/gemini-3.1-flash-tts-preview).

**Nota:** los precios son los de proveedor publicados por OpenRouter. Se usan como referencia de los precios de Google. Confirmar en `ai.google.dev/gemini-api/docs/pricing` antes de firmar presupuesto.

## 2. Costo de la API de IA

**Supuestos por sesión (4 turnos):** chat ~1.000 tokens de entrada y ~150 de salida por turno; evaluación ~2.750 de entrada y ~310 de salida; gestos de cámara 12 cuadros de ~1.200 de entrada y ~120 de salida; TTS ~150 tokens de texto y ~400 de audio por turno; transcripción ocasional (4 clips de ~10 s).

| Componente (por sesión)                           | Modelo                    |        USD |    COP |
| ------------------------------------------------- | ------------------------- | ---------: | -----: |
| Chat (4 turnos)                                   | gemini-3.5-flash-lite     |     0,0027 |    9,6 |
| Evaluación + coach                                | gemini-3.5-flash-lite     |     0,0016 |    5,7 |
| Gestos de cámara (12)                             | gemini-3.5-flash-lite     |     0,0079 |   28,0 |
| Transcripción (opcional)                          | gemini-3.5-flash-lite     |     0,0009 |    3,1 |
| TTS (4 turnos)                                    | gemini-3.8-flash-lite-tts |     0,0099 |   35,0 |
| **Total por sesión con voz de servidor y cámara** |                           | **0,0230** | **81** |
|                                                   |                           |            |        |

Variantes por sesión:

| Configuración | USD | COP |
|---|---:|---:|
| Con voz de servidor y cámara | 0,0230 | 81 |
| Con voz de servidor, sin cámara | 0,0151 | 53 |
| Sin voz de servidor (Web Speech), con cámara | 0,0131 | 46 |
| Sin voz de servidor ni cámara | 0,0052 | 18 |

El TTS es ~43 % del costo por sesión y los gestos de cámara ~34 %. El costo de la cámara escala con la duración de la sesión.

| Volumen | API/mes USD | API/mes COP | API/año USD | API/año COP |
|---|---:|---:|---:|---:|
| 116 sesiones/año (~10/mes) | 0,23 | 813 | 2,67 | 9.437 |
| 1.500 sesiones/mes | 34,50 | 122.025 | 414 | 1,46 M |
| 15.000 sesiones/mes | 345,00 | 1,22 M | 4.140 | 14,64 M |

## 3. Infraestructura

**A. Demo (Vercel + Neon):**

| Servicio | Precio | USD/mes | COP/mes |
|---|---|---:|---:|
| Vercel Pro, con 1 developer seat y USD 20 de crédito de uso ([fuente](https://vercel.com/pricing.md)) | verificado | 20,00 | 70.739 |
| Neon Launch, gasto típico con carga intermitente y 1 GB ([fuente](https://neon.com/pricing)) | verificado | 15,00 | 53.054 |
| Firecrawl Free | verificado | 0,00 | 0 |
| **Total** | | **35,00** | **123.794** |

Hobby de Vercel no sirve para uso institucional (prohíbe uso comercial). Neon Free (USD 0, 1 GB) sirve para una demo sin tráfico, pero no para el piloto.

**B. Piloto en Azure con Dockerfile + docker-compose:**

| Componente | Precio | USD/mes | COP/mes |
|---|---|---:|---:|
| VM `Standard_B2s` (2 vCPU, 4 GB), pago por uso, eastus | verificado (API Azure) | 30,37 | 107.408 |
| Disco administrado `P10` (128 GB), LRS | verificado (19,71 + 0,91 de montaje) | 20,62 | 72.932 |
| IP pública estática Standard | verificado (0,005 USD/h × 730 h) | 3,65 | 12.910 |
| Firecrawl Hobby (5.000 páginas/mes) | verificado | 16,00 | 56.591 |
| Respaldos y dominio | **no verificado** | 5,00 | 17.685 |
| **Subtotal infraestructura** | | **75,64** | **267.526** |
| API de IA (10 sesiones/mes) | verificado | 0,23 | 813 |
| Mantenimiento (14 h/mes) | | 70,00 | 247.587 |
| **Total piloto** | | **145,87** | **515.926** |

**Base de datos incluida en la VM:** la aplicación usa **PostgreSQL 16** (`postgres:16-alpine`), que corre como contenedor dentro del mismo `docker-compose` sobre la VM, con volumen `confia_pgdata` y esquema en `db/schema.sql`. Al ser software libre no paga licencia, y al no ser un servicio gestionado no genera factura propia: su costo ya está dentro de la VM y del disco `P10`. Por eso el piloto y la producción no llevan una línea de "base de datos", a diferencia de la demo, que usa Neon como servicio gestionado.

**Alternativa holgada:** la misma configuración con `Standard_B2ms` (2 vCPU, 8 GB) sube la VM de USD 30,37 a USD 60,74, es decir **+USD 364 al año (+COP 1,29 M)**. Vale la pena si la `B2s` se queda corta de memoria con Next.js, PostgreSQL y Docker en la misma máquina.

**C. Producción a 15.000 sesiones/mes:**

| Componente | Precio | USD/mes | COP/mes |
|---|---|---:|---:|
| VM `Standard_B4ms` (4 vCPU, 16 GB), pago por uso, eastus | verificado (API Azure) | 121,18 | 428.609 |
| Disco administrado `P10` (128 GB), LRS | verificado | 20,62 | 72.932 |
| IP pública estática Standard | verificado | 3,65 | 12.910 |
| Firecrawl Standard (100.000 créditos/mes) | verificado | 83,00 | 293.568 |
| Respaldos y dominio | **no verificado** | 10,00 | 35.370 |
| **Subtotal infraestructura** | | **238,45** | **843.389** |
| API de IA (15.000 sesiones/mes) | verificado | 345,00 | 1,22 M |
| Mantenimiento (130 h/mes) | | 650,00 | 2,30 M |
| **Total producción** | | **1.233,45** | **4.362.716** |

**Notas de Azure:**
- Los precios son de eastus. Azure no tiene región en Colombia. Brazil South puede tener mejor latencia y precios distintos; verificar antes de decidir.
- No incluido: tráfico de salida (egress), que no pude verificar.
- Las reservas de 1 año pueden reducir el costo de la VM. No verificadas.

## 4. Mantenimiento

Tarifa: **USD 5/h** (COP 17.685/h).

| Nivel | Horas/mes | USD/mes | COP/mes | USD/año | COP/año |
|---|---:|---:|---:|---:|---:|
| Mínimo (demo) | 4 | 20 | 70.739 | 240 | 848.870 |
| **Piloto ajustado (usado en el resumen)** | 14 | 70 | 247.587 | 840 | 2,97 M |
| Moderado (piloto con soporte amplio) | 38 | 190 | 672.022 | 2.280 | 8,06 M |
| **Alto (usado en producción)** | 130 | 650 | 2,30 M | 7.800 | 27,59 M |

Para 116 sesiones al año, el nivel moderado está sobredimensionado. El piloto ajustado (12–16 h/mes) es un juicio, no una medición.

## 5. Costos globales del año 1

Inversión inicial incluida (Docker 24–40 h + puesta en marcha 8–16 h = USD 160–280). Migración de dependencias diferida. La demo del hackathon ya se incurrió (~USD 113) y no se suma.

| Reparto del año | Piloto USD | Producción USD | Inicial USD | **Total año 1 USD** | **Total COP** |
|---|---:|---:|---:|---:|---:|
| 12 meses piloto | 1.750 | — | 160–280 | **1.910–2.030** | 6,76–7,18 M |
| 9 piloto + 3 producción | 1.313 | 3.700 | 160–280 | **5.173–5.293** | 18,30–18,72 M |
| **6 piloto + 6 producción (elegido)** | **875** | **7.401** | **160–280** | **8.436–8.556** | **29,84–30,26 M** |
| 3 piloto + 9 producción | 438 | 11.101 | 160–280 | **11.699–11.819** | 41,38–41,80 M |
| 12 meses producción | — | 14.801 | 160–280 | **14.961–15.081** | 52,92–53,34 M |

**Horizontes con el reparto 6+6 y luego producción sostenida:**

| Horizonte | USD | COP |
|---|---:|---:|
| Año 1 (6+6) | 8.436–8.556 | 29,84–30,26 M |
| Año 2 (producción sostenida) | 14.801 | 52,35 M |
| Año 3 (producción sostenida) | 14.801 | 52,35 M |
| **TCO 3 años** | **38.099** | **134,75 M** |

**Horizontes si todo el horizonte es piloto:**

| Horizonte | `B2s` USD | `B2s` COP | `B2ms` USD | `B2ms` COP |
|---|---:|---:|---:|---:|
| Año 1 (con inversión inicial) | 1.910–2.030 | 6,76–7,18 M | 2.275–2.395 | 8,05–8,47 M |
| 3 años | 5.411–5.531 | 19,14–19,56 M | 6.505–6.625 | 23,01–23,43 M |
| 5 años | 8.912–9.032 | 31,53–31,95 M | 10.734–10.854 | 37,97–38,39 M |

## 6. Costo unitario por sesión

Las dos bases de cálculo se separan a propósito: la **operación** aísla el costo recurrente, y el **año 1 completo** reparte también la inversión inicial (Docker y puesta en marcha), que se paga una sola vez.

| Fase y base de cálculo | Cálculo | USD por sesión | COP por sesión |
|---|---|---:|---:|
| Piloto `B2s`, solo operación (sin inversión inicial) | 1.750 / 116 | **15,09** | **53.372** |
| Piloto `B2s`, año 1 completo (con inversión inicial) | 1.910–2.030 / 116 | **16,47–17,50** | **58.254–61.897** |
| Producción, solo operación | 14.801 / 180.000 | **0,0822** | **291** |
| Producción, año 1 completo (con inversión inicial) | 14.961–15.081 / 180.000 | **0,0831–0,0838** | **294–296** |

Comparando solo operación, la diferencia es de ~184 veces (15,09 frente a 0,0822). En el piloto casi todo es costo fijo: la VM y las horas de mantenimiento se pagan igual con 10 o con 1.500 sesiones al mes. Es el número que un cliente institucional va a cuestionar, y la respuesta es que el piloto es una inversión de validación, no una operación de volumen.

## 7. Hallazgos que afectan el costo

1. **Cuota de tokens por proceso:** `GEMINI_TOKEN_BUDGET=50000` es un contador en memoria. Una sesión consume ~25.000 tokens, así que desde la segunda sesión por proceso la IA cae a mock hasta reiniciar. Corregir antes del piloto. En producción, con varias sesiones por instancia, esto invalida la medición de costo por sesión.
2. **Timeout de `/api/scenarios/generate`:** Firecrawl (10 s) + Gemini con reintento (hasta 24 s) = hasta 34 s, por encima de `maxDuration = 30`. Riesgo de 504 con scrape cobrado.
3. **`/api/chat` no declara `maxDuration`.**
4. **Vercel Hobby no es válido para uso institucional.**
5. **Sondeo de gestos cada 10 s** con cámara encendida: ~34 % del costo de API por sesión. Desactivar la cámara en el piloto ahorra USD 0,0079 por sesión (COP 28), y en producción ahorra USD 1.427 al año (COP 5,05 M).
6. **La `B2s` tiene 4 GB.** Con Next.js + PostgreSQL + Docker en la misma máquina puede ir justa bajo carga. Medir memoria en las primeras semanas del piloto y, si hace falta, pasar a `B2ms` (+USD 364/año, +COP 1,29 M/año).

## 8. Preguntas abiertas

1. Confirmar los precios de Gemini en la página oficial desde un navegador con sesión (los usados vienen de OpenRouter).
2. Confirmar la región de Azure (eastus como referencia, o Brazil South por latencia desde Bogotá).
3. Cotizar respaldos y dominio (hoy estimados en USD 5–10/mes).
4. Definir si el mantenimiento en producción son realmente 130 h/mes; es el supuesto más grande del TCO.
