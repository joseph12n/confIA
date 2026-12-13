# Guía de estilo · ConfIA — «Niebla Bogotá»

> **Qué es:** el sistema visual y de interacción completo del frontend de ConfIA, una **página web con un agente de voz integrado**. Está escrito para entregárselo como contexto a un agente de código o de diseño (Claude, v0, Figma AI) y para que el equipo revise PRs con él.
>
> **De dónde sale:**
> 1. **Lenguaje visual y estructura:** el concepto *Aclik — AI Chatbot Mobile App* (Mehbubur Rahman, Dribbble).
> 2. **Colores, tipografía y uso de logo:** el *Manual de uso de Marca Ciudad «Bogotá»* (actualización de octubre de 2024), Alcaldía Mayor de Bogotá.
> 3. **Accesibilidad:** WCAG 2.1 AA (Resolución 1519 de 2020, MinTIC).
>
> **Jerarquía de fuentes:** 1) el manual de marca, 2) esta guía, 3) `docs/PROMPT-FIGMA.md` y los tokens actuales de `src/app/globals.css`. Si esta guía choca con el manual, manda el manual. Si `PROMPT-FIGMA.md` o `globals.css` chocan con esta guía, manda esta guía (§19).
>
> **Convención:** **DEBE** y **NUNCA** son obligatorios. **PREFERIR** es el valor por defecto, salvo razón justificada en el PR.
>
> **Versión 2 (13 de diciembre de 2026):** el **rojo Bogotá pasa a ser el color principal** sobre un fondo claro con **niebla roja**; el azul queda como acento. El agente se representa con el **aro de partículas** que ya existe en el repo (`ParticleOrb`). Los cambios están marcados con **(v2)** y resumidos en §21. Mockups de referencia: lienzo «ConfIA · Mockups Niebla Bogotá» (cabina, resultado, login, entidades e impacto).

---

## 1. Reglas de oro (resumen para el agente)

Si solo lees esta sección, cumple esto:

1. **(v2) El rojo es el color principal.** Tres colores, tres valores de marca (manual, págs. 11–13): **rojo = POTENTE** (color principal: acción, navegación activa, voz en vivo, el agente y las cifras clave), **amarillo = CLARA** (claridad, logro, «pensando») y **azul = SIMPLE** (acento secundario: tarjetas del ciudadano simulado y datos).
2. Colores oficiales exactos: **rojo `#E4032E`**, **amarillo `#FAB62D`**, **azul `#1D509D`** y **texto `#1D1E1C`**. NUNCA uses otros rojos ni amarillos de marca (el `#E3272A` del repo queda reemplazado).
3. **(v2)** El ~70 % de la pantalla es **niebla roja sobre fondo claro**: blancos, neutros y tintes suaves de rojo (en el fondo `niebla-roja`: `#FFF9FA`, `#FEF2F4`, `#FAD5DA`). NUNCA pintes el fondo de la página entera en rojo sólido: se ve pesado. El rojo fuerte va en elementos, no en superficies grandes.
4. **(v2) Un solo foco por vista** (el aro, un titular o la tarjeta de brecha) y **un solo botón primario rojo por vista**. La navegación activa, los indicadores de turno y las cifras en rojo no cuentan como botón primario.
5. El amarillo NUNCA lleva texto blanco ni se usa como texto sobre fondo claro (1.8:1). Siempre va con texto `tinta #1D1E1C`.
6. **Tipografía de marca: Museo Sans Condensed** (manual). Si no hay licencia web, el sustituto es **Barlow Semi Condensed**. El texto largo va en **Museo Sans**, o en **Open Sans** si no hay licencia.
7. Dos registros tipográficos: **marca** (Condensed 900, titulares de impacto) y **voz** (Condensed 500, frases grandes y tranquilas del agente, al estilo Aclik).
8. **Todo lo que se toca es píldora; todo lo que contiene es una tarjeta de 20–28 px de radio.**
9. **(v2)** La profundidad viene del **vidrio esmerilado, las sombras teñidas de rojo (`rgba(187,2,38,…)`) y el aire**. Nada de bordes grises gruesos ni sombras negras.
10. Los degradados NUNCA mezclan familias de color (nada de rojo→azul ni de tricolor) y NUNCA van detrás del logo (manual, pág. 22).
11. El **logo oficial** va solo sobre blanco o sobre un color plano, con su área de reserva, y nunca se redibuja, recolorea ni lleva efectos (§4.3).
12. La «A» y los acentos de la marca NO son iconos ni avatares de ConfIA. El agente tiene **su propio símbolo: el aro de partículas**.
13. **(v2) El aro es el agente** (`ParticleOrb`, §12.2): 96 partículas en anillo alrededor de un núcleo suave. En reposo es **rojo Bogotá** y lento; **escuchando es rojo profundo, más rápido y más abierto**; pensando es **amarillo** y se contrae; hablando es rojo, rápido y amplio. Cambia de estado con transición suave.
14. Mientras el micrófono está abierto se ve SIEMPRE: el aro en estado *escuchando*, el botón de micrófono rojo y el texto «Micrófono activo». El micrófono NUNCA queda abierto fuera del estado *escuchando*.
15. Todo lo que dice el agente aparece también **como texto** (subtítulos). El estado del orbe se anuncia en `aria-live`.
16. Texto con contraste ≥ 4.5:1 (≥ 3:1 si es ≥ 24 px). Usa solo los pares de §5.9.
17. Iconos: **Lucide, trazo de 1.5 px**. Prohibidos los emojis como iconos.
18. Todo respeta `prefers-reduced-motion`: el orbe pasa a estático y conserva el estado con color y texto.

---

## 2. Contexto del producto

- **ConfIA, Gimnasio Diario de Cuidadores de la Confianza:** micro-prácticas de atención ciudadana de unos 2 minutos para servidores públicos de la Alcaldía de Bogotá. El servidor conversa **por voz** (o por texto) con un **ciudadano simulado por IA** y recibe una evaluación.
- **Web responsive:** escritorio 1440, tablet 768 y móvil 390. Es mobile-first en composición, porque la referencia es móvil, y se adapta a escritorio con una columna central y paneles flotantes (§9).
- **Vistas:** `/` cabina del servidor público (voz y chat), `/entidades` tablero del líder de entidad, `/impacto` tablero de la Alcaldía y `/login`.
- **Voz:** reconocimiento con Web Speech API (`SpeechRecognition`, `es-CO`) y respuesta hablada con `speechSynthesis`. Componentes actuales: `InterviewBooth`, `ParticleOrb` (estados `idle | listening | thinking | speaking`) y `EmotionalPausePanel`.
- **Privacidad por diseño** (Ley 1581 de 2012): la práctica es anónima por defecto, ConfIA no guarda audio y el documento nunca se muestra.

---

## 3. ADN de la referencia (Aclik) y su traducción

| Rasgo de Aclik | En ConfIA |
| :--- | :--- |
| Monocromía fría (pizarra y pervinca) | Niebla en **azul Bogotá**. Rojo y amarillo con roles cerrados. |
| Fondo de niebla: blanco arriba y luz azulada que sube desde abajo | Degradado `niebla` en las vistas conversacionales (§5.8). |
| Un solo foco por pantalla | Regla de oro 4. |
| Orbe de vidrio como identidad de la IA (en miniatura es el avatar) | El orbe es el agente, con cuatro estados de color (§12). |
| Titulares grandes en peso regular | Registro **voz**: Condensed 500, de 28 a 40 px (§6). |
| Transcripción con frases pasadas en gris y la actual en tinta | Transcripción progresiva (§12.6). |
| Etiquetas en mayúsculas espaciadas | `eyebrow` y botones en Condensed 700, en mayúsculas. |
| Botones, chips y burbujas en píldora | Radio `full` en todo lo táctil (§7). |
| Respuesta de la IA en tarjeta casi negra | **Tarjeta noche** en `azul-950` (§11.8). |
| Compositor flotante: texto, barra de herramientas y botón de envío circular | Compositor (§11.7). |
| Profundidad por desenfoque, casi sin bordes | Vidrio y sombras teñidas (§8). |
| Iconos de trazo fino | Lucide con trazo de 1.5 px (§10). |
| Mucho aire, una columna, alineación a la izquierda | Escala de espaciado amplia (§9). |

---

## 4. Marca Ciudad Bogotá: lo que exige el manual

### 4.1 Colores oficiales (manual, pág. 16)

| Color | HEX | RGB | CMYK | Pantone |
| :--- | :--- | :--- | :--- | :--- |
| **Rojo Bogotá** | `#E4032E` | 228 · 3 · 46 | 0 · 94 · 73 · 0 | 185 C · P 48-8 U |
| **Amarillo Bogotá** | `#FAB62D` | 250 · 182 · 45 | 0 · 33 · 89 · 0 | 1235 C · P 17-7 U |

Colores del sistema que aparecen en el manual (no son de logo, pero sí de marca):
- **Azul `#1D509D`**: fondo de la lámina «SIMPLE» (pág. 11). En la pág. 25 aparece casi idéntico (`#164F9D`) en la «A» del acento principal.
- **Texto `#1D1E1C`**: color de todo el texto corrido del manual.
- **Tintes de fondo `#FEEDCD`** (amarillo claro) **y `#F8C7CD`** (rojo claro): se usan en los grafismos grandes de estrella y «A» (págs. 4, 8 y 24).
- **Secundarios** (fondos de la versión invertida, pág. 21, y acentos temáticos, pág. 25): naranja `#EC751E`, teal `#009991`, verde `#69B12F`, verde oscuro `#00943F`, vino `#871342`, azul medio `#0076AE` y navy `#2D306A`, entre otros.

> El sistema anterior del repo usaba `#E3272A`, `#F9D248` y `#225495`. **Quedan reemplazados** por los valores oficiales de arriba.

### 4.2 Tipografía del manual
El manual usa **Museo Sans Condensed**: **900** para titulares, **500** para texto corrido y **700** para destacados. Los titulares van en rojo o amarillo sobre blanco, y en blanco sobre rojo. Las etiquetas de sección son **cintillos**: un rectángulo rojo con texto blanco en Condensed 900 (págs. 15–29).

### 4.3 Logo (lockup Alcaldía + BOGOTÁ)
- El lockup oficial es el escudo «Alcaldía Mayor de Bogotá D.C.», una línea divisoria y el logo **BOGOTÁ** (págs. 1–2). Usa **solo los archivos oficiales en SVG**.
- **Fondos permitidos:** la versión a color sobre blanco, la versión blanca (invertida) sobre un color plano (rojo, azul o los colores de la pág. 21) y la versión en blanco y negro (pág. 20).
- **Tamaño mínimo** (pág. 19): logo horizontal de **100 px de ancho** (50 px de alto); símbolo de **30 px de ancho** (50 px de alto).
- **Área de reserva** (pág. 17): 1X libre a cada lado, siendo X el módulo que define el manual. Ningún elemento de la UI invade esa zona.
- **NUNCA** (pág. 22): poner el logo sobre degradados, fondos partidos en dos colores, fotos o fondos recargados, ni con bajo contraste; crear marcas nuevas a partir de él; añadirle sombra, glow o vidrio; deformarlo ni recolorearlo.
- La «A» y sus acentos **no se usan para crear logotipos ni completar palabras** (pág. 23). Su uso lo supervisa la Consejería Distrital de Comunicaciones (pág. 25). Por eso ConfIA **no usa la A ni la estrella** como icono, avatar ni orbe.
- El **patrón** de acentos (págs. 28–29) es para piezas de comunicación (afiches, pendones, portadas). NUNCA va detrás de texto de interfaz.
- En **móvil**, si el lockup no cabe con el logo a 100 px o más, el header muestra solo el wordmark de ConfIA y el lockup pasa al footer.

---

## 5. Color

### 5.1 Roles (lo más importante)

| Familia | Valor de marca | Rol en la UI | Dónde aparece |
| :--- | :--- | :--- | :--- |
| **Rojo** (v2: principal) | POTENTE | Color principal: acción, navegación, selección, foco, voz en vivo, el agente y cifras clave | Niebla roja, navegación activa, chips seleccionados, botón primario y de envío, micrófono grabando, aro de partículas, indicador de turnos, palabra destacada del titular, KPI de impacto, tarjeta de brecha prioritaria, error |
| **Amarillo** | CLARA | Claridad y logro: «listo», «entendido», micro-hábito | Botón *Listo*, aro pensando, ícono del micro-hábito, `::selection` |
| **Azul** (v2: acento) | SIMPLE | Acento secundario y datos | Tarjeta noche del ciudadano simulado, serie «Empatía» en gráficas, enlaces dentro de la tarjeta noche |

**(v2) Exclusividad:** como máximo **un botón primario rojo**, **una tarjeta de rojo sólido** (la brecha prioritaria en `/impacto`) y **un elemento amarillo** por vista. La navegación activa, los indicadores de turno y las cifras en rojo no compiten con ellos porque son pequeños. Mientras se escucha, el aro, el botón de micrófono y el badge «Micrófono activo» cuentan como un solo grupo «en vivo».

### 5.2 Azul Bogotá: escala tonal (la «niebla»)

| Token | HEX | Uso | Texto blanco encima |
| :--- | :--- | :--- | :--- |
| `azul-50` | `#F6F8FB` | Inicio de la niebla, hover suave | — |
| `azul-100` | `#EBEFF6` | Burbuja del usuario, badges | — |
| `azul-200` | `#D9E1EE` | Niebla media, anillo del botón de voz, barras de onda en reposo | — |
| `azul-300` | `#BBCAE2` | Base de la niebla; *eyebrow* y foco sobre la tarjeta noche | — |
| `azul-400` | `#8EA8CE` | Enlaces dentro de la tarjeta noche (6.8:1) | ✗ |
| `azul-500` | `#5C81B8` | Resplandor del orbe; ondas al hablar | ✗ **(4.0:1, prohibido)** |
| **`azul-700`** | **`#1D509D`** | **Marca (SIMPLE):** enlaces, foco, selección, navegación activa, barras de onda activas | ✓ 7.8:1 |
| `azul-800` | `#173E7A` | Hover / pressed del azul, texto sobre vidrio | ✓ 10.5:1 |
| `azul-900` | `#102C56` | Inicio del degradado de la tarjeta noche | ✓ 13.9:1 |
| `azul-950` | `#0B1E3C` | **Noche:** tarjeta del agente, botón circular del header | ✓ 16.6:1 |

### 5.3 Rojo Bogotá (POTENTE)

| Token | HEX | Uso |
| :--- | :--- | :--- |
| `rojo-50` | `#FDEDF0` | Fondo de error y alerta crítica |
| `rojo-100` | `#F8C7CD` | Tinte del manual: interior del orbe escuchando |
| **`rojo-600`** | **`#E4032E`** | **Marca:** botón primario, micrófono en vivo, ondas de escucha, titulares de marca (blanco encima: 4.8:1) |
| `rojo-700` | `#BB0226` | Hover y fin del degradado primario; **texto rojo pequeño** (6.7:1) |
| `rojo-800` | `#9B021F` | Estado presionado |

`rojo-600` solo funciona como texto **a partir de 24 px** (sobre `canvas` baja a 4.5:1). Para texto rojo pequeño, usa `rojo-700`.

### 5.4 Amarillo Bogotá (CLARA)

| Token | HEX | Uso |
| :--- | :--- | :--- |
| `amarillo-50` | `#FFF9EE` | Niebla cálida |
| `amarillo-100` | `#FEEDCD` | Tinte del manual: fondo del micro-hábito, interior del orbe pensando |
| **`amarillo-500`** | **`#FAB62D`** | **Marca:** botón *Listo*, orbe pensando, borde del micro-hábito (tinta encima: 9.4:1) |
| `amarillo-600` | `#E6A729` | Hover del amarillo |

Sobre `azul-950`, el amarillo sí funciona como texto (9.3:1); úsalo para titulares de marca sobre fondo noche. Sobre `azul-700` llega a 4.4:1, así que solo sirve para texto de 24 px o más.

### 5.5 Neutros

| Token | HEX | Uso |
| :--- | :--- | :--- |
| `blanco` | `#FFFFFF` | Superficies, header, tarjetas |
| `canvas` | `#F4F6FA` | Fondo de tableros y vistas sin niebla |
| `gris-100` | `#E9ECF2` | Separadores suaves, *skeletons* |
| `gris-200` | `#D8DCE4` | Borde del chip no seleccionado (decorativo) |
| `gris-450` | `#808796` | Línea de campos subrayados, borde del botón secundario, frases pasadas de la transcripción. **Como texto, solo desde 24 px** (3.6:1). |
| `gris-600` | `#5E6573` | Texto secundario, *placeholders*, temporizador (5.9:1) |
| `gris-700` | `#4B5260` | Texto secundario sobre la zona azul de la niebla, fondo de los tooltips (7.9:1) |
| **`tinta`** | **`#1D1E1C`** | **Todo el texto principal** (color del manual, 16.7:1) |

### 5.6 Semánticos (puntaje 1.0–10.0)

| Estado | Texto | Fondo | Contraste | Origen |
| :--- | :--- | :--- | :--- | :--- |
| Positivo (≥ 7.5) | `#00793C` | `#E5F3EA` | 4.8:1 | Verde del manual (pág. 21) |
| Intermedio (5.0–7.4) | `#9A4A0E` | `#FDF0E3` | 5.6:1 | Derivado del naranja del manual |
| Crítico (< 5.0) | `#BB0226` | `#FDEDF0` | 5.9:1 | `rojo-700` |

Los semánticos viven solo en pills, badges, resultados y gráficas, nunca en la conversación.

### 5.7 Gráficas (4 ejes de evaluación)

Colores tomados de la paleta secundaria del manual; todos superan 3:1 sobre blanco.

| Serie | Color | Contraste |
| :--- | :--- | :--- |
| Empatía | `#1D509D` (azul) | 7.8:1 |
| Claridad | `#009991` (teal) | 3.5:1 |
| Desescalamiento | `#D45222` (naranja oscuro) | 4.2:1 |
| Resolución | `#871342` (vino) | 9.5:1 |

- Las líneas de referencia y las rejillas van en `gris-200`. La brecha crítica se marca **solo** con `rojo-600`.
- Cada serie se identifica también por forma o etiqueta directa, nunca solo por color.

### 5.8 Degradados (los únicos permitidos)

| Token | Valor | Uso |
| :--- | :--- | :--- |
| **(v2) `niebla-roja`** | `linear-gradient(180deg, #FFFFFF 0%, #FFF9FA 40%, #FEF2F4 78%, #FAD5DA 100%)` (tintes un 25 % más cerca del blanco que los del manual) | **Fondo por defecto de todas las vistas** (cabina, resultado, login, entidades e impacto), justo debajo del header blanco. La luz roja sube hacia el compositor o el pie. |
| `niebla` | `linear-gradient(180deg, #FFFFFF 0%, #F6F8FB 40%, #D9E1EE 78%, #BBCAE2 100%)` | (v1, reemplazada por `niebla-roja`). Solo si una vista necesita un fondo frío. |
| `niebla-alta` | `linear-gradient(180deg, #D9E1EE 0%, #F6F8FB 38%, #FFFFFF 100%)` | Login y formularios. Empieza debajo del header blanco. |
| `niebla-calida` | `linear-gradient(180deg, #FFFFFF 0%, #FFF9EE 45%, #FEEDCD 100%)` | Resultado y logro (evaluación terminada) |
| `grad-potente` | `linear-gradient(180deg, #E4032E 0%, #BB0226 100%)` | Botón primario y botón de envío |
| `grad-noche` | `linear-gradient(180deg, #102C56 0%, #0B1E3C 100%)` | Tarjeta del agente |
| `orbe-calma` | `radial-gradient(circle at 35% 30%, #FFFFFF 0%, #D9E1EE 28%, #5C81B8 62%, #1D509D 100%)` | Orbe en reposo |
| `orbe-escucha` | `radial-gradient(circle at 35% 30%, #FFFFFF 0%, #F8C7CD 28%, #E4032E 66%, #BB0226 100%)` | Orbe escuchando |
| `orbe-piensa` | `radial-gradient(circle at 35% 30%, #FFFFFF 0%, #FEEDCD 28%, #FAB62D 66%, #E6A729 100%)` | Orbe pensando |
| `orbe-habla` | `radial-gradient(circle at 35% 30%, #FFFFFF 0%, #BBCAE2 24%, #1D509D 64%, #102C56 100%)` | Orbe hablando |

NUNCA: degradados entre familias (rojo↔azul, rojo↔amarillo), arcoíris o tricolor, degradados detrás del logo ni texto sobre un degradado sin verificar el contraste en su punto más claro y en el más oscuro.

### 5.9 Pares de contraste aprobados (WCAG 2.1)

| Texto / fondo | Ratio | Uso |
| :--- | :--- | :--- |
| `tinta` / `blanco` | 16.7 | Texto general |
| `tinta` / `azul-100` | 14.5 | Burbuja del usuario |
| `tinta` / `amarillo-500` | 9.4 | Botón *Listo* |
| `blanco` / `azul-950` | 16.6 | Tarjeta noche |
| `azul-300` / `azul-950` | 10.0 | *Eyebrow* en la tarjeta noche |
| `azul-400` / `azul-950` | 6.8 | Enlaces en la tarjeta noche |
| `amarillo-500` / `azul-950` | 9.3 | Titular de marca sobre noche |
| `blanco` / `azul-700` | 7.8 | Chip seleccionado, navegación activa |
| `azul-700` / `blanco` | 7.8 | Enlaces |
| `blanco` / `rojo-600` | 4.8 | Botón primario, micrófono en vivo |
| `blanco` / `rojo-700` | 6.7 | Fin del degradado primario |
| `rojo-700` / `rojo-50` | 5.9 | Error |
| `gris-600` / `blanco` | 5.9 | Texto secundario |
| `gris-700` / `azul-200` | 5.9 | Texto secundario sobre la zona baja de la niebla |
| `blanco` / `gris-700` | 7.9 | Tooltip |
| `gris-450` / `blanco` | 3.6 | Solo texto ≥ 24 px y elementos no textuales |
| ✗ `blanco` / `amarillo-500` | 1.8 | **Prohibido** |
| ✗ `amarillo-500` / `blanco` | 1.8 | **Prohibido** (el manual lo usa en impresos; en la web no) |
| ✗ `blanco` / `azul-500` | 4.0 | **Prohibido** |
| ✗ `gris-600` / `azul-200` | 4.4 | **Prohibido** (usa `gris-700`) |

### 5.10 Proporción

```
(v2)
Niebla roja y neutros (blanco, #FFF7F8, rojo-50, rojo-100, grises)   ██████████████  ~70 %
Rojo Bogotá (rojo-600…800): acciones, navegación, aro, cifras, brecha ████            ~20 %
Azul noche (tarjetas del ciudadano) y series de gráficas              █               ≤ 8 %
Amarillo                                                              ▌               ≤ 2 %
```

NUNCA uses el rojo sólido como fondo de página ni de paneles grandes (header, columnas laterales): se ve pesado. El header es blanco y los paneles son vidrio sobre la niebla roja.

---

## 6. Tipografía

### 6.1 Familias

| Rol | Familia oficial (manual) | Sustituto web libre | Pila CSS |
| :--- | :--- | :--- | :--- |
| **Marca** (titulares, voz, botones, etiquetas, cifras) | **Museo Sans Condensed** | **Barlow Semi Condensed** (SIL OFL) | `"Museo Sans Condensed", "Barlow Semi Condensed", "Arial Narrow", sans-serif` |
| **Texto** (párrafos largos, formularios, tablas, mensajes) | Museo Sans | **Open Sans** (ya vendorizada) | `"Museo Sans", "Open Sans", system-ui, sans-serif` |

- Museo Sans y Museo Sans Condensed son tipografías comerciales (exljbris): **requieren licencia web**. Sin licencia, usa los sustitutos.
- Las fuentes se **vendorizan** en `src/app/fonts/` con `next/font/local`, como hoy: el build no depende de Google Fonts.
- **Jost queda retirada.**

### 6.2 Escala

| Estilo | Familia · peso | Tamaño / interlínea | Tracking | Uso |
| :--- | :--- | :--- | :--- | :--- |
| `marca-xl` | Marca 900 | 56/56 (móvil 40/42) | −0.01em | Héroe de inicio, puntaje final |
| `marca-lg` | Marca 900 | 40/44 (móvil 32/36) | −0.01em | Título de página |
| `voz-xl` | Marca 500 (Barlow: 400) | 40/46 | −0.01em | Invitación de la cabina en escritorio |
| `voz` | Marca 500 (Barlow: 400) | 32/38 (móvil 28/34) | −0.01em | Transcripción, saludo, invitación |
| `titulo` | Marca 700 | 24/30 | 0 | Títulos de sección |
| `subtitulo` | Marca 700 | 18/24 | 0 | Títulos de tarjeta, wordmark |
| `cuerpo-lg` | Texto 400 | 16/24 | 0 | Compositor, párrafos destacados |
| `cuerpo` | Texto 400 | 15/22 (mínimo 14) | 0 | Mensajes, descripciones |
| `apoyo` | Texto 400 | 13/18 | 0 | Ayudas, labels de campo, tooltips |
| `eyebrow` | Marca 700, MAYÚSCULAS | 12/16 | +0.08em | Etiqueta del agente, secciones, enlaces del pie |
| `boton` | Marca 700, MAYÚSCULAS | 15/16 | +0.06em | Botones |
| `cifra` | Marca 500 o 900, `tabular-nums lining-nums` | KPI 48 · temporizador 14 | 0 | Puntajes, contadores, `00:30` |

### 6.3 Reglas
- **Registro marca** (900): una vez por vista como máximo, para el mensaje de impacto. Va en `rojo-600` o `tinta` sobre blanco, en blanco sobre rojo o azul plano y en amarillo solo sobre `azul-950`.
- **Registro voz** (500): todo lo que «dice» el agente en grande. Nunca va en negrita.
- **Jerarquía por color** en el registro voz: la línea principal en `tinta` y la de apoyo en `gris-450`, al mismo tamaño. Por ejemplo, «Buenos días, Ana» en tinta y «¿Qué atención quieres practicar hoy?» en gris.
- Mayúsculas solo en `eyebrow` y `boton`, con un máximo de 4 palabras. Nunca en frases.
- Alineación a la izquierda por defecto. Solo se centra el héroe de la cabina, bajo el orbe.
- Ancho de línea: 60–68 caracteres en párrafos y 18–24 en el registro voz.
- **Wordmark «ConfIA»:** Marca 900, 20 px, «Conf» en `tinta` e «IA» en `rojo-600`.

---

## 7. Forma

**Todo lo que se toca es píldora; todo lo que contiene es una tarjeta muy redondeada.**

| Token | Valor | Aplicación |
| :--- | :--- | :--- |
| `radio-sm` | 8 px | Tooltips, miniaturas, cintillo |
| `radio-md` | 14 px | Tarjetas de sugerencia, campos contenidos, selects |
| `radio-lg` | 20 px | Tarjetas, tarjeta noche, burbuja del usuario, tarjetas de tablero |
| `radio-xl` | 28 px | Compositor, paneles flotantes, *sheets*, modales |
| `radio-full` | 9999 px | Botones, chips, badges, botones circulares, *segmented control*, orbe |

- Radios anidados: el interno es igual al externo menos el padding.
- No hay esquinas vivas en la UI. La única excepción es el **cintillo** de sección, que conserva el rectángulo del manual con `radio-sm`.

---

## 8. Profundidad

### 8.1 Vidrio esmerilado
```css
background: rgba(255, 255, 255, 0.72);
backdrop-filter: blur(20px) saturate(140%);
border: 1px solid rgba(255, 255, 255, 0.65); /* filo de luz, no línea gris */
```
- Se usa en el compositor, el CTA flotante sobre la niebla, los paneles flotantes, el *segmented control* de roles y el botón de voz en reposo.
- **Fallback obligatorio:** con `@supports not (backdrop-filter: blur(1px))` o `prefers-reduced-transparency: reduce`, el fondo pasa a `rgba(255,255,255,0.96)`.
- Como máximo dos capas de vidrio apiladas. NUNCA aplicar vidrio al logo.

### 8.2 Sombras teñidas (nunca `rgba(0,0,0,…)`)

| Token | Valor | Uso |
| :--- | :--- | :--- |
| `sombra-1` | `0 1px 2px rgba(16,44,86,.06), 0 4px 12px rgba(16,44,86,.06)` | Chips, tarjetas de sugerencia, header al hacer scroll |
| `sombra-2` | `0 2px 6px rgba(16,44,86,.06), 0 16px 40px rgba(29,80,157,.12)` | Tarjetas, compositor, CTA de vidrio |
| `sombra-3` | `0 24px 64px rgba(16,44,86,.18)` | Modales, *sheets* |
| `glow-potente` | `0 8px 24px rgba(228,3,46,.28), inset 0 1px 0 rgba(255,255,255,.25)` | Botón primario, botón de envío |
| `glow-orbe` | `0 0 48px 12px rgba(92,129,184,.35)` | Orbe en calma |

### 8.3 Bordes
Solo existen en el chip no seleccionado (`gris-200`), el botón secundario (`gris-450`), la línea del campo subrayado (`gris-450`) y la tarjeta de tablero sobre `canvas` (`gris-100`, opcional). En los demás casos separan el aire y la sombra.

---

## 9. Espaciado y layout web

- **Base 4 px.** Escala: `4 · 8 · 12 · 16 · 20 · 24 · 32 · 40 · 56 · 72`.
- Padding lateral: 20 px en móvil, 32 px en tablet y 40 px en escritorio.
- Entre elementos relacionados, 8–12 px; entre bloques, 32–40 px; encima de un titular de los registros voz o marca, 40 px o más. **Ante la duda, más aire.**
- Breakpoints: `390 · 768 · 1024 · 1440`.

### 9.1 Estructura de página
- **Header** (blanco sólido, porque lleva el logo, §4.3):
  - Escritorio: 64 px. A la izquierda, el lockup oficial y, tras un separador, el wordmark ConfIA. En el centro, la navegación por rol como *segmented control* de vidrio (v2: activo: píldora `rojo-600` con texto blanco; opciones: «Servidor público», «Líder de entidad», «Alcaldía de Bogotá»). A la derecha, la sesión.
  - Móvil: 56 px. A la izquierda, el botón `Menu`; en el centro, el wordmark; a la derecha, un botón circular `azul-950` de 36 px con `Plus` (nueva práctica).
  - Sin borde: al hacer scroll aparece `sombra-1`.
- **Niebla:** arranca justo debajo del header; su primer color es `#FFFFFF`, así que empalma sin corte.
- **Cabina en escritorio:** la niebla cubre todo el viewport. La conversación va en una columna centrada de **máximo 720 px**. El panel de configuración y contexto del caso es un *sheet* de vidrio **flotante** de 360–400 px, separado 16 px del borde, con `radio-xl` y colapsable. En móvil se convierte en un drawer a pantalla completa.
- **Tableros:** fondo `canvas`, ancho máximo de 1200 px, retícula de 12 columnas con gutter de 24 px.
- **Footer:** blanco, separado del contenido por 56 px. Lleva el lockup a color, los enlaces en `eyebrow` `azul-700` («PRIVACIDAD · LEY 1581», «MANUAL DE SERVICIO V3») y la nota de privacidad en `apoyo` `gris-600`.
- **Si se publica como sitio oficial de una entidad**, debe incluir la barra superior GOV.CO y el pie institucional que pide la Resolución 1519 de 2020 (Anexo 2). Hay que confirmarlo con la oficina TIC.

---

## 10. Iconografía

- **Set único:** `lucide-react` con `strokeWidth={1.5}`. Radix Icons queda como legado: se migra por vista y **NUNCA** se mezclan los dos sets en una misma pantalla.
- Tamaños: 16 px en línea con texto, 20 px en barras de herramientas, 24 px en el header y 28 px en el botón de voz.
- Color: `currentColor`.
- Significados fijos: `Plus` (nuevo / CTA), `Sparkles` (enviar al agente), `Mic` (hablar), `Square` (detener), `MicOff` (sin micrófono), `Volume2` / `VolumeX` (voz activa / silencio), `Paperclip` (adjuntar), `Menu`, `X`, `Check`, `ArrowRight`.
- Prohibido: emojis como iconos, la «A» o la estrella de la marca como iconos e iconos rellenos mezclados con iconos de trazo.

---

## 11. Componentes

### 11.1 Botones

| Variante | Forma | Estilo | Uso |
| :--- | :--- | :--- | :--- |
| **Primario** (POTENTE) | Píldora | `grad-potente` + `glow-potente`, texto blanco `boton`, icono final opcional (`Plus`, `ArrowRight`) | **Uno por vista:** «EMPEZAR PRÁCTICA +», «INICIAR SESIÓN» |
| **Listo** (CLARA) | Píldora | `amarillo-500`, texto `tinta`, sin glow | Estado de cierre: «FINALIZAR Y EVALUAR» desde el turno 3 |
| **Secundario** | Píldora | Transparente, borde 1 px `gris-450`, texto `tinta` | Alternativas: «CONTINUAR COMO ANÓNIMO» |
| **Vidrio** | Píldora | Vidrio + `sombra-2`, texto `azul-800` | CTA flotante sobre la niebla |
| **Enlace** | Sin forma | `azul-700`, subrayado en hover | Navegación textual |
| **Icono noche** | Círculo de 36–40 px | `azul-950`, icono blanco | `Plus` del header |
| **Icono fantasma** | Círculo de 40 px | Transparente, icono `tinta`, hover `azul-50` | Barra del compositor |
| **Enviar** | Círculo de 44 px | `grad-potente` + `glow-potente`, icono `Sparkles` blanco | Compositor |
| **Peligro** | Píldora | `rojo-50`, texto `rojo-700` | Acciones destructivas |

- Alturas: `lg` 52 px (CTA móvil de ancho completo), `md` 44 px y `sm` 36 px. Ningún objetivo táctil mide menos de 44 × 44 px.
- Estados: *hover* con `translateY(-1px)` y un glow un poco más intenso; *active* vuelve a `translateY(0)` y en el primario pasa a `rojo-800`; *disabled* al 50 % de opacidad, sin glow y con `cursor: not-allowed`. Foco según §15.
- El primario y el botón de voz en vivo **no conviven** como dos rojos sólidos: mientras se escucha, Enviar queda deshabilitado (gris).

### 11.2 Cintillo de sección (dispositivo del manual)
Rectángulo `rojo-600` con `radio-sm` y padding de 4 × 12 px, con texto blanco en Marca 900 de 14 px. Sirve para rotular secciones de los tableros y del reporte («RESULTADO», «BRECHA PRIORITARIA»). Máximo uno por vista y nunca en la cabina.

### 11.3 Chips (selección)
- Píldora de 34 px, padding horizontal de 14 px y texto `cuerpo` de 14 px.
- **No seleccionado:** fondo `blanco`, borde 1 px `gris-200`, texto `tinta` y `sombra-1`.
- **(v2) Seleccionado:** fondo `rojo-600`, texto blanco y sin borde. `Check` de 14 px opcional.
- Van en nube (`flex-wrap`, gap de 8 px) con una ayuda arriba en `apoyo` `gris-600`: «Puedes elegir hasta 3».
- Al llegar al límite, los demás chips bajan al 50 % de opacidad y reciben `aria-disabled`. La nube es un grupo con `role="group"` y cada chip lleva `aria-pressed`.

### 11.4 Badge
- Píldora de 24 px con fondo `azul-100`, texto `azul-800` de 12 px y un mini-orbe de 8 px delante («Reconocimiento de voz»).
- Las variantes semánticas (§5.6) siguen la misma forma.
- El badge **«Micrófono activo»** tiene fondo `rojo-50`, texto `rojo-700` y un punto `rojo-600` pulsante. Solo aparece en el estado *escuchando*.

### 11.5 Campos
- **Subrayado** (login y formularios cortos): label `apoyo` `gris-600` arriba e input `cuerpo-lg` `tinta` con solo una línea inferior de 1 px `gris-450`. En foco, la línea pasa a 2 px `azul-700`. En error, la línea es `rojo-700` y debajo aparece un mensaje en `rojo-700` con icono. El label está siempre visible.
- **Contenido** (selects y campos del panel de configuración): fondo `blanco`, `radio-md`, borde 1 px `gris-200` y 44 px de alto.

### 11.6 Tooltip / hint
Rectángulo `radio-sm` con fondo `gris-700` al 92 %, texto `apoyo` blanco y padding de 6 × 10 px. Solo guía el primer uso y desaparece tras la primera interacción.

### 11.7 Compositor
- Tarjeta de vidrio con `radio-xl` y `sombra-2`, separada 16 px de los bordes y de la parte inferior (respeta `env(safe-area-inset-bottom)`).
- **Zona superior:** textarea auto-expandible de 1 a 5 líneas, en `cuerpo-lg`, con *placeholder* `gris-600` («Escribe tu respuesta…»).
- **Zona inferior:** fondo `blanco` sólido con `radio-lg` interno. A la izquierda, iconos fantasma (`Mic`, `Paperclip`); a la derecha, **Enviar**.
- Mientras el agente responde, Enviar se convierte en `Square` (detener).

### 11.8 Mensajes de la conversación
- **(v2) Turno del usuario (servidor público):** tarjeta `blanco` con borde 1 px `rojo-100` y `radio-lg`, texto `cuerpo` `tinta`, alineada a la derecha y con un ancho máximo del 80 %. Si fue por voz, incluye un reproductor: botón circular de 28 px, `cifra` y mini-onda `rojo-600`.
- **Turno del agente (ciudadano simulado o evaluador):** **tarjeta noche** (`grad-noche`, `radio-lg`, padding de 16–20 px) a ancho completo. Arriba lleva un *eyebrow* `azul-300` con un mini-orbe de 12 px: «CIUDADANO · DON ÁLVARO» o «EVALUADOR CONFIA». El texto va en `cuerpo` blanco, el secundario en `azul-300` y los enlaces en `azul-400`.
- 16 px entre turnos. No hay avatares de persona: el mini-orbe identifica al agente.
- **Escribiendo:** mini-orbe de 12 px respirando y el texto en `apoyo` `gris-600`: «Don Álvaro está respondiendo…».

### 11.9 Tarjetas de sugerencia
- Fondo `blanco`, `radio-md`, padding de 12–14 px, `sombra-1`, 160–180 px de ancho y texto `cuerpo` de 14 px con un máximo de 2 líneas.
- Carrusel horizontal con `scroll-snap`, gap de 8 px y sin barra visible. **La última tarjeta queda cortada** en el borde para insinuar que hay más.

### 11.10 Tarjetas de tablero y KPI
- Fondo `blanco`, `radio-lg`, `sombra-2`, padding de 24 px y título `subtitulo`.
- KPI en `cifra` 900 de 48 px y `tinta`, con la etiqueta en `eyebrow` `gris-600`.
- **(v2)** La tarjeta de acento («Brecha prioritaria») es la **única tarjeta de rojo sólido** de la vista: fondo `rojo-600`, texto blanco, cifra en `marca` 900 de 64 px y `glow-potente` como sombra.
- Gráficas según §5.7.

### 11.11 Banner de micro-hábito
**(v2)** Fondo `amarillo-100`, `radio-lg`, un **ícono circular `amarillo-500` de 40 px** (`Lightbulb`, trazo `tinta`) a la izquierda, *eyebrow* «MICRO-HÁBITO PARA MAÑANA» y una recomendación de 18 palabras o menos en `cuerpo` `tinta`. Sin borde lateral de color: es un recurso genérico que la guía evita.

---

## 12. Agente de voz

### 12.1 Máquina de estados

Los nombres en código coinciden con `OrbState` de `ParticleOrb`.

| Estado (`OrbState`) | Entra cuando… | Orbe | Botón de voz | Anuncio `aria-live` | Onda |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **inactivo** (`idle`) | Carga la vista o termina un turno | `orbe-calma`, respira en 4 s | Vidrio, `Mic` `azul-700` | — | Oculta |
| **escuchando** (`listening`) | El usuario toca el micrófono o pulsa la barra espaciadora | `orbe-escucha`, **reacciona a la voz** y emite ondas (§12.3) | `rojo-600` sólido + `Square`, con `aria-pressed="true"` | «Te escucho» | Barras `azul-700` en vivo |
| **pensando** (`thinking`) | Termina el turno (toque, o silencio de más de 1.5 s en modo manos libres) | `orbe-piensa`, brillo girando, escala 0.94 | Vidrio deshabilitado | «Don Álvaro está pensando…» | Oculta |
| **hablando** (`speaking`) | Empieza `speechSynthesis` | `orbe-habla`, reacciona a la voz del agente y emite ondas azules suaves | Vidrio + `Mic` (tocar interrumpe) | «Don Álvaro está hablando» | Barras `azul-500` |
| **silenciado** | Se activa el toggle «Silencio» | `orbe-calma` sin ondas | Disponible | «Voz desactivada: respuestas solo en texto» | — |
| **error** | Micrófono denegado, sin red o falla del STT | `orbe-calma` en escala de grises al 60 %, sin animación | Vidrio + `MicOff` | Mensaje claro + salida a texto | — |

**Transiciones:**
- El cambio de color se hace con un **fundido cruzado de capas en 240 ms** (los degradados no se animan directamente).
- Al entrar en *escuchando*, el orbe hace un «pop» de escala 1 → 1.06 → 1 en 420 ms.
- Al salir, las ondas **terminan su ciclo**; nunca se cortan de golpe.

### 12.2 (v2) El aro de partículas: el símbolo del agente

El agente se representa con el **aro de partículas** que ya existe en `src/components/interview/ParticleOrb.tsx` (canvas 2D, `aria-hidden`). Reemplaza al orbe de vidrio de la v1, que queda como alternativa (§12.2b).

- **Composición:** 96 partículas distribuidas en anillo alrededor de un **núcleo suave** (un círculo del mismo color al 12 % de opacidad). Cada partícula tiene distancia, fase, tamaño (1–2 px) y velocidad propios; su opacidad oscila entre 0.3 y 0.8.
- **Sobre fondo claro (v2), el aro va en rojo.** Si un día se pone sobre un panel rojo sólido, las partículas pasan a blanco.

| Estado (`OrbState`) | Color de las partículas | Velocidad | Radio del anillo | Temblor |
| :--- | :--- | :--- | :--- | :--- |
| `idle` (reposo) | `rojo-600` `#E4032E` | 0.28 | 0.60 | 0.08 |
| `listening` (escuchando) | `rojo-700` `#BB0226` | 0.95 | 0.70 | 0.14 |
| `thinking` (pensando) | `amarillo-600` `#E6A729` | 1.50 | 0.52 | 0.24 |
| `speaking` (hablando) | `rojo-600` `#E4032E` | 1.25 | 0.78 | 0.26 |

- **Transición:** al cambiar de estado, color, velocidad, radio y temblor se interpolan con un factor de 0.08 por cuadro, así que el aro nunca salta.
- **Tamaños:** 148 px en la cabina, 180 px en el login, 12 px como mini-aro estático en etiquetas.
- **Movimiento reducido:** con `prefers-reduced-motion` se dibuja un solo cuadro estático, con la misma composición.
- **Implementación:** hoy `ParticleOrb` lee los colores de `--confia-on-color` y `--confia-accent`. Para la v2 debe leer `--confia-rojo-600`, `--confia-rojo-700` y `--confia-amarillo-600`, según la tabla. Los comportamientos de escucha de §12.3 (reacción a la voz, ondas, asentimiento) siguen aplicando al aro: el nivel de voz puede escalar el radio del anillo y la opacidad de las partículas.

### 12.2b Anatomía del orbe de vidrio (v1, alternativa)

Capas, de atrás hacia delante:
```
.orbe                 contenedor (tamaño)
  .orbe__onda ×3      anillos concéntricos (escuchando / hablando)
  .orbe__cuerpo       animación de respiración / asentimiento
    .orbe__nucleo     escala y resplandor según --nivel
      .orbe__capa ×4  calma · escucha · piensa · habla (fundido cruzado)
      .orbe__brillo   reflejo especular blanco arriba a la izquierda (efecto vidrio)
```

| Tamaño | Uso |
| :--- | :--- |
| 8–12 px | Badge, *eyebrow* del agente, «escribiendo» (sin ondas) |
| 40 px | Saludo de inicio |
| 112 px (móvil 96) | Héroe de la cabina |

El orbe es decorativo (`aria-hidden="true"`). **El estado siempre se comunica también con texto.**

### 12.3 La animación «te estoy escuchando» (especificación)

El objetivo es que el usuario **sienta que el agente lo está oyendo**. Para eso se combinan cinco comportamientos:

1. **Reacción a la voz en tiempo real.**
   - Un medidor escribe `--nivel` (de 0 a 1) en el orbe en cada frame.
   - El núcleo escala `1 + 0.16 × nivel`.
   - El resplandor rojo crece: desenfoque `32 px + 56 px × nivel` y opacidad `0.22 + 0.40 × nivel`.
   - **Ataque rápido** (unos 50 ms) para que responda al instante y **caída lenta** (unos 200 ms) para que no tiemble.
2. **Ondas de presencia.**
   - Tres anillos de 2 px `rojo-600` se expanden de escala 1 a 1.75 mientras se desvanecen (opacidad 0.55 → 0) en 1.8 s, desfasados 0.6 s.
   - La opacidad del grupo es `0.35 + 0.65 × nivel`: cuando hablas, las ondas se intensifican; en silencio quedan tenues, pero siguen ahí.
3. **Respiración atenta.** Con el nivel por debajo de 0.05, el cuerpo respira con escala 1 ↔ 1.03 cada **1.6 s**, más rápido que los 4 s del reposo. Transmite «sigo atento».
4. **Asentimiento («ajá»).**
   - Cuando el usuario hace una **pausa corta** (350–900 ms) después de hablar al menos 1.2 s, el orbe asiente una vez: `translateY(0 → 3px → 0)` y `scaleY(1 → 0.97 → 1)` en 420 ms.
   - Como máximo, un asentimiento cada 2.5 s.
   - Es lo que más humaniza la escucha.
5. **Transcripción viva** (§12.6): las palabras aparecen mientras hablas.

Acompañan a la animación:
- El badge «Micrófono activo» en la barra superior de la cabina.
- El temporizador `cifra` en `gris-600` sobre el botón (máximo 60 s por turno; en los últimos 10 s pasa a `rojo-700`).
- El anuncio «Te escucho» en `aria-live`.

**Con `prefers-reduced-motion`:** sin escala, ondas, respiración ni asentimiento. Se muestra un **anillo estático** de 3 px `rojo-600` a 6 px del orbe cuya **opacidad** sigue a `--nivel` (no hay movimiento espacial), más el texto «Te escucho».

### 12.4 Implementación de referencia

**Por qué hace falta un medidor aparte:** `SpeechRecognition` no expone el audio. Para medir el nivel se abre en paralelo un `getUserMedia` **solo para medir**: no se graba, no se envía y se cierra al salir de *escuchando*. `speechSynthesis` tampoco expone el audio, así que la voz del agente se simula con eventos `boundary` (palabra a palabra).

```ts
// src/lib/voice/level.ts — escribe --nivel (0..1) en un elemento sin re-renderizar React.
export async function meterMicrophone(
  el: HTMLElement,
  onShortPause?: () => void, // dispara el «asentimiento»
): Promise<() => void> {
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: { echoCancellation: true, noiseSuppression: true },
  });
  const ctx = new AudioContext();
  const source = ctx.createMediaStreamSource(stream);
  const analyser = ctx.createAnalyser();
  analyser.fftSize = 1024;
  source.connect(analyser); // no se conecta a destination: sin eco
  const buf = new Float32Array(analyser.fftSize);

  let level = 0, raf = 0, last = performance.now();
  let speakingMs = 0, silentMs = 0, lastNod = 0;

  const tick = (now: number) => {
    const dt = now - last; last = now;
    analyser.getFloatTimeDomainData(buf);
    let sum = 0;
    for (let i = 0; i < buf.length; i++) sum += buf[i] * buf[i];
    const rms = Math.sqrt(sum / buf.length); // voz normal ≈ 0.02–0.2
    const target = Math.min(1, Math.max(0, (rms - 0.01) * 6));
    level += (target - level) * (target > level ? 0.35 : 0.08); // ataque ≈50 ms, caída ≈200 ms
    el.style.setProperty("--nivel", level.toFixed(3));

    if (target > 0.08) { speakingMs += dt; silentMs = 0; }
    else {
      silentMs += dt;
      if (speakingMs > 1200 && silentMs > 350 && silentMs < 900 && now - lastNod > 2500) {
        lastNod = now; speakingMs = 0; onShortPause?.();
      }
      if (silentMs >= 900) speakingMs = 0;
    }
    raf = requestAnimationFrame(tick);
  };
  raf = requestAnimationFrame(tick);

  return () => {
    cancelAnimationFrame(raf);
    stream.getTracks().forEach((t) => t.stop()); // apaga el indicador del navegador
    void ctx.close();
    el.style.setProperty("--nivel", "0");
  };
}

// Voz del agente: envolvente simulada por palabra (speechSynthesis no expone audio).
export function meterSpeech(u: SpeechSynthesisUtterance, el: HTMLElement): void {
  let level = 0, target = 0, raf = 0, sawBoundary = false;
  const started = performance.now();
  u.addEventListener("boundary", () => { sawBoundary = true; target = 0.55 + Math.random() * 0.35; });
  const tick = (now: number) => {
    // Algunas voces no emiten "boundary": se usa un ritmo silábico sintético (~4.5 Hz).
    if (!sawBoundary && now - started > 400) target = 0.45 + 0.3 * Math.abs(Math.sin(now / 70));
    target *= 0.94;
    level += (target - level) * 0.25;
    el.style.setProperty("--nivel", level.toFixed(3));
    raf = requestAnimationFrame(tick);
  };
  const stop = () => { cancelAnimationFrame(raf); el.style.setProperty("--nivel", "0"); };
  u.addEventListener("start", () => { raf = requestAnimationFrame(tick); });
  u.addEventListener("end", stop);
  u.addEventListener("error", stop);
}
```

```html
<div class="orbe" data-estado="escuchando" aria-hidden="true">
  <span class="orbe__onda"></span><span class="orbe__onda"></span><span class="orbe__onda"></span>
  <div class="orbe__cuerpo">
    <div class="orbe__nucleo">
      <span class="orbe__capa orbe__capa--calma"></span>
      <span class="orbe__capa orbe__capa--escucha"></span>
      <span class="orbe__capa orbe__capa--piensa"></span>
      <span class="orbe__capa orbe__capa--habla"></span>
      <span class="orbe__brillo"></span>
    </div>
  </div>
</div>
<p class="sr-only" aria-live="polite">Te escucho</p>
```

```css
.orbe { --nivel: 0; --tam: 112px; position: relative; width: var(--tam); aspect-ratio: 1; }
.orbe__cuerpo, .orbe__nucleo, .orbe__capa, .orbe__onda { position: absolute; inset: 0; border-radius: 9999px; }
.orbe__nucleo {
  transform: scale(calc(1 + var(--nivel) * 0.16));
  box-shadow: 0 0 calc(32px + var(--nivel) * 56px) calc(6px + var(--nivel) * 18px) var(--orbe-glow);
  --orbe-glow: rgb(92 129 184 / 0.35);
}
.orbe__capa { opacity: 0; transition: opacity 240ms var(--confia-ease); }
.orbe__capa--calma   { background: var(--confia-orbe-calma); }
.orbe__capa--escucha { background: var(--confia-orbe-escucha); }
.orbe__capa--piensa  { background: var(--confia-orbe-piensa); }
.orbe__capa--habla   { background: var(--confia-orbe-habla); }
.orbe[data-estado="inactivo"]   .orbe__capa--calma,
.orbe[data-estado="silenciado"] .orbe__capa--calma,
.orbe[data-estado="error"]      .orbe__capa--calma,
.orbe[data-estado="escuchando"] .orbe__capa--escucha,
.orbe[data-estado="pensando"]   .orbe__capa--piensa,
.orbe[data-estado="hablando"]   .orbe__capa--habla { opacity: 1; }
.orbe__brillo {
  position: absolute; left: 22%; top: 16%; width: 34%; height: 22%; border-radius: 50%;
  background: radial-gradient(closest-side, rgb(255 255 255 / 0.85), transparent);
}

/* Reposo */
.orbe[data-estado="inactivo"] .orbe__cuerpo { animation: orbe-respira 4s ease-in-out infinite; }

/* Escuchando */
.orbe[data-estado="escuchando"] .orbe__nucleo { --orbe-glow: rgb(228 3 46 / calc(0.22 + var(--nivel) * 0.4)); }
.orbe[data-estado="escuchando"] .orbe__cuerpo { animation: orbe-atento 1.6s ease-in-out infinite; }
.orbe[data-estado="escuchando"].orbe--asiente .orbe__cuerpo { animation: orbe-asiente 420ms var(--confia-ease) 1; }
.orbe__onda { border: 2px solid transparent; opacity: 0; }
.orbe[data-estado="escuchando"] .orbe__onda {
  border-color: rgb(228 3 46 / calc(0.35 + var(--nivel) * 0.65));
  animation: orbe-onda 1.8s var(--confia-ease) infinite;
}
.orbe__onda:nth-child(2) { animation-delay: 0.6s; }
.orbe__onda:nth-child(3) { animation-delay: 1.2s; }

/* Pensando */
.orbe[data-estado="pensando"] .orbe__cuerpo { transform: scale(0.94); }
.orbe[data-estado="pensando"] .orbe__brillo { transform-origin: 64% 164%; animation: orbe-gira 2s linear infinite; }

/* Hablando */
.orbe[data-estado="hablando"] .orbe__nucleo { --orbe-glow: rgb(29 80 157 / calc(0.25 + var(--nivel) * 0.35)); }
.orbe[data-estado="hablando"] .orbe__onda {
  border-color: rgb(92 129 184 / 0.4);
  animation: orbe-onda 2.4s var(--confia-ease) infinite;
}

/* Error / silenciado */
.orbe[data-estado="error"] .orbe__nucleo { filter: grayscale(1); opacity: 0.6; }

@keyframes orbe-respira { 0%, 100% { transform: scale(1); } 50% { transform: scale(1.04); } }
@keyframes orbe-atento  { 0%, 100% { transform: scale(1); } 50% { transform: scale(1.03); } }
@keyframes orbe-asiente { 0%, 100% { transform: translateY(0) scaleY(1); } 40% { transform: translateY(3px) scaleY(0.97); } }
@keyframes orbe-onda    { from { transform: scale(1); opacity: 0.55; } to { transform: scale(1.75); opacity: 0; } }
@keyframes orbe-gira    { to { transform: rotate(360deg); } }

@media (prefers-reduced-motion: reduce) {
  .orbe__cuerpo, .orbe__onda, .orbe__brillo { animation: none !important; }
  .orbe__nucleo { transform: none; }
  .orbe[data-estado="escuchando"] .orbe__nucleo {
    outline: 3px solid rgb(228 3 46 / calc(0.4 + var(--nivel) * 0.6));
    outline-offset: 6px;
  }
}
```

- El asentimiento se dispara desde `onShortPause` añadiendo la clase `orbe--asiente`, que se retira en `animationend`.
- Si se conserva el `ParticleOrb` de canvas, este debe aceptar una entrada `nivel` y adoptar los cuatro colores y comportamientos anteriores: la especificación de §12.3 manda sobre la implementación.

### 12.5 Onda de voz
- Entre 40 y 56 barras verticales de 2 px, con gap de 3 px, radio `full`, centradas en el eje y de 4 a 40 px de alto.
- La altura sale de `getByteFrequencyData` (las bandas de la voz, entre 85 y 4000 Hz) y se aplica con `transform: scaleY()` para usar la GPU.
- Colores: `azul-700` en vivo, `azul-500` cuando habla el agente y `azul-200` en reposo.
- Debajo va el temporizador en `cifra`. Con *reduced motion*, las barras quedan estáticas a la altura mínima.

### 12.6 Transcripción progresiva y subtítulos
- **Mientras el usuario habla:** texto en el registro `voz`, alineado a la izquierda en la mitad superior. Los resultados *interim* van en `gris-450` y los *final* en `tinta`. Cada palabra entra con `opacity 0 → 1` y `blur(6px) → 0` en 240 ms.
- **Mientras el agente habla:** el texto completo aparece en la tarjeta noche (**subtítulos siempre activos**, también con la voz encendida). Opcionalmente, la palabra en curso se resalta en blanco y las siguientes van en `azul-300`, usando `boundary`.

### 12.7 Interacción, permisos y privacidad
- **Push-to-talk por defecto:** tocar el micrófono abre la escucha y volver a tocarlo la cierra. En escritorio, la **barra espaciadora** hace lo mismo cuando el foco no está en un campo de texto, y `Esc` cancela. El botón lleva `aria-pressed` y el label «Hablar» o «Detener».
- **Manos libres** (opcional): el turno se cierra tras 1.5 s de silencio.
- **Interrumpir al agente** (*barge-in*): tocar el micrófono mientras habla ejecuta `speechSynthesis.cancel()` y pasa directamente a *escuchando*.
- **Permiso del micrófono:** antes del primer `getUserMedia`, una tarjeta explica: «Para practicar por voz necesitamos tu micrófono. Solo se activa mientras el orbe está en rojo. ConfIA no guarda tu audio; tu navegador lo convierte en texto». Botones: «PERMITIR MICRÓFONO» (primario) y «PREFIERO ESCRIBIR» (secundario).
- **Permiso denegado:** estado *error* con instrucciones breves para habilitarlo y el compositor de texto activo.
- **Navegador sin voz:** «Tu navegador no permite practicar por voz. Usa Chrome o Edge, o escribe tu respuesta».
- **Latencia:** si *pensando* dura más de 8 s, aparece «Está tardando más de lo normal» y el botón «REINTENTAR».
- **Indicadores de micrófono abierto, siempre a la vez:** orbe rojo, botón rojo y badge «Micrófono activo». Al salir de *escuchando*, se detienen **todas** las pistas de audio.
- **Voz activa / Silencio:** un toggle (*segmented control* de vidrio) en la barra superior de la cabina.

### 12.8 Microcopy de voz (es-CO, tuteo)

| Momento | Texto |
| :--- | :--- |
| Invitación | «Toca el micrófono y responde como lo harías en ventanilla» |
| Hint del primer uso | «Toca el botón para empezar a hablar» |
| Escuchando | «Te escucho» |
| Pensando | «Don Álvaro está pensando…» |
| Hablando | «Don Álvaro está hablando» |
| Sin micrófono | «No pudimos usar tu micrófono. Puedes escribir tu respuesta» |
| Fin de práctica | «¡Listo! Veamos cómo te fue» |

---

## 13. Patrones de pantalla

| Patrón | Vista | Composición |
| :--- | :--- | :--- |
| **Inicio / héroe** | Llegada a `/` | (v2) Header blanco y luego `niebla-roja`. Aro de partículas de 148–180 px. Titular `marca-xl` («Practica hoy, atiende mejor mañana») en `tinta` con una palabra en `rojo-600`. Apoyo en `cuerpo-lg` `gris-600`. Primario «EMPEZAR PRÁCTICA +». |
| **Saludo** | Regreso del servidor | Mini-orbe de 40 px. Debajo, «Buenos días, Ana» en `voz` `tinta` y la pregunta en `voz` `gris-450`. Carrusel de escenarios sugeridos y compositor flotante. |
| **Personalización** | Configuración de la práctica | Título `titulo`, ayuda en `apoyo` y nube de chips (entidad, tema, nivel de tensión). CTA de vidrio «EMPEZAR PRÁCTICA +». |
| **Voz en reposo** | Cabina antes de hablar | Orbe en el tercio superior e invitación en `voz-xl` centrada. Abajo, *hint*, temporizador y botón de voz de 72 px. |
| **Escuchando** | Cabina grabando | Badge «Micrófono activo». Transcripción progresiva arriba, orbe rojo con ondas, onda de voz y botón rojo `Square`. |
| **Conversación** | Cabina, turnos 1–4 | Barra superior con la barra de turnos («Turno 2 / 4»), el badge de tensión y el toggle de voz. Turnos en `azul-100` y en tarjeta noche. Compositor abajo. «FINALIZAR Y EVALUAR» es secundario y pasa a **Listo** (amarillo) desde el turno 3. |
| **Resultado** | Reporte de evaluación | (v2) `niebla-roja`, *eyebrow* «RESULTADO · ENTIDAD · ESCENARIO» y puntaje en `marca` 900 de 120 px en `rojo-600`. Tres pilares (Emocionales, Técnicas y Estratégicas «Aún no se mide»), los 4 ejes con barra `rojo-600`, tabla «lo que dijiste / cómo decirlo mejor» y micro-hábito. Primario «NUEVA PRÁCTICA +». |
| **Bienvenida** | `/login` | (v2) Dos columnas sobre `niebla-roja`: a la izquierda el lockup, el aro en reposo y el titular `marca` 900 «Practica hoy, atiende mejor mañana» con «mejor» en `rojo-600`; a la derecha una tarjeta blanca con el formulario y los 3 accesos demo de un clic en píldoras `rojo-50`. Titular `voz` «Bienvenido de nuevo». Campos subrayados (documento y contraseña), primario de ancho completo y secundario «CONTINUAR COMO ANÓNIMO». Pie con enlaces en `eyebrow`. |
| **Tablero** | `/entidades`, `/impacto` | (v2) Fondo `niebla-roja`, tarjetas blancas con `sombra-2` teñida de rojo, fila de KPIs en una sola tarjeta (el KPI de hábito en `rojo-600`), gráficas (§5.7) y la tarjeta roja de «Brecha prioritaria». En `/entidades`, panel de vidrio a la izquierda (origen) y tarjeta blanca de vista previa a la derecha. |

---

## 14. Movimiento

- Curva `cubic-bezier(0.2, 0, 0, 1)`. Duraciones: 120 ms (micro), 240 ms (base), 420 ms (entradas grandes) y 4000 ms (respiración).
- **Entradas:** fundido con desplazamiento de 12–16 px hacia arriba. En los titulares de los registros voz y marca se suma `blur(6px) → 0`, la firma de Aclik. Cascada de 40–60 ms.
- El compositor y los *sheets* entran desde abajo en 420 ms.
- La niebla puede derivar muy lentamente (ciclos de 20 s o más, desplazamiento del 5 % o menos).
- Con `prefers-reduced-motion: reduce` solo quedan fundidos de 120 ms (el orbe sigue §12.3).

---

## 15. Accesibilidad (obligatorio)

- **WCAG 2.1 AA** (Resolución 1519 de 2020, MinTIC, Anexo 1).
- Texto ≥ 4.5:1; texto grande (≥ 24 px, o ≥ 18.66 px en negrita) ≥ 3:1; componentes y gráficos ≥ 3:1. Solo se usan los pares de §5.9.
- **Foco visible:** `outline: 2px solid #1D509D; outline-offset: 2px` (el azul se mantiene en el foco porque contrasta con el rojo y con la niebla roja). Dentro de la tarjeta noche, `#BBCAE2` (10:1). En botones rojos el anillo va por fuera, gracias al offset, sobre el fondo claro, así que se mantiene `#1D509D`.
- Ningún estado depende solo del color: el orbe, la tensión, los puntajes y las series llevan texto o forma.
- Objetivos táctiles ≥ 44 × 44 px; el botón de voz mide 72 px.
- `lang="es-CO"`. Una región `aria-live="polite"` anuncia los estados del agente y la transcripción final.
- Subtítulos del agente siempre visibles. La voz es opcional: todo se puede hacer por texto.
- El vidrio tiene fallback sólido (§8.1). Toda animación respeta `prefers-reduced-motion`.
- Enlace «Saltar al contenido» al inicio (ya existe en `layout.tsx`).

---

## 16. Tono del microcopy

- **Tuteo**, frases cortas y verbos de acción. Español de Colombia.
- Para el servidor público, un tono cercano y de acompañamiento, nunca punitivo: en lugar de «Fallaste», di «Aquí puedes mejorar».
- Los botones son verbos en mayúsculas con un máximo de 3 palabras: «EMPEZAR PRÁCTICA», «ENVIAR», «REINTENTAR».
- Nunca se piden ni se muestran la cédula ni el correo en la práctica anónima.

---

## 17. Hacer / No hacer

| ✓ Hacer | ✗ No hacer |
| :--- | :--- |
| Usar los HEX oficiales `#E4032E`, `#FAB62D` y `#1D509D`. | Usar los valores antiguos (`#E3272A`, `#F9D248`, `#225495`) u otros rojos y amarillos. |
| Mantener un foco y un rojo sólido por vista. | Poner varios elementos de color a competir. |
| Llevar la escucha con orbe rojo, ondas, asentimiento y texto. | Dejar el micrófono abierto sin indicador o fuera de *escuchando*. |
| Escribir frases del agente en Condensed 500 grande. | Escribir frases largas en Condensed 900 o en mayúsculas. |
| Separar con aire, desenfoque y sombra teñida. | Usar bordes grises gruesos o sombras negras duras. |
| Usar amarillo con texto `tinta`, en poca superficie. | Poner texto blanco sobre amarillo o amarillo como texto sobre blanco. |
| Hacer degradados dentro de una misma familia. | Hacer degradados rojo↔azul, tricolores o detrás del logo. |
| Usar el logo oficial en SVG sobre blanco o color plano, con área de reserva. | Redibujar, recolorear o deformar el logo, o ponerle sombra o vidrio. |
| Usar el orbe como símbolo del agente. | Usar la «A», la estrella o los acentos de la marca como iconos o avatar. |
| Usar Lucide con trazo de 1.5 px. | Mezclar Lucide con Radix en una vista o usar emojis. |

---

## 18. Tokens

### 18.1 Variables (`src/app/globals.css`)

```css
:root {
  /* Azul Bogotá — SIMPLE */
  --confia-azul-50:  #F6F8FB;
  --confia-azul-100: #EBEFF6;
  --confia-azul-200: #D9E1EE;
  --confia-azul-300: #BBCAE2;
  --confia-azul-400: #8EA8CE;
  --confia-azul-500: #5C81B8; /* nunca con texto blanco */
  --confia-azul-700: #1D509D; /* marca */
  --confia-azul-800: #173E7A;
  --confia-azul-900: #102C56;
  --confia-azul-950: #0B1E3C; /* noche */

  /* Rojo Bogotá — POTENTE (Pantone 185 C) */
  --confia-rojo-50:  #FDEDF0;
  --confia-rojo-100: #F8C7CD;
  --confia-rojo-600: #E4032E; /* marca */
  --confia-rojo-700: #BB0226;
  --confia-rojo-800: #9B021F;

  /* Amarillo Bogotá — CLARA (Pantone 1235 C) */
  --confia-amarillo-50:  #FFF9EE;
  --confia-amarillo-100: #FEEDCD;
  --confia-amarillo-500: #FAB62D; /* marca */
  --confia-amarillo-600: #E6A729;

  /* Neutros */
  --confia-blanco:   #FFFFFF;
  --confia-canvas:   #F4F6FA;
  --confia-gris-100: #E9ECF2;
  --confia-gris-200: #D8DCE4;
  --confia-gris-450: #808796; /* texto solo ≥ 24 px */
  --confia-gris-600: #5E6573;
  --confia-gris-700: #4B5260;
  --confia-tinta:    #1D1E1C;

  /* Semánticos */
  --confia-positivo: #00793C;   --confia-positivo-bg: #E5F3EA;
  --confia-intermedio: #9A4A0E; --confia-intermedio-bg: #FDF0E3;
  --confia-critico: #BB0226;    --confia-critico-bg: #FDEDF0;

  /* Gráficas */
  --confia-serie-empatia: #1D509D;
  --confia-serie-claridad: #009991;
  --confia-serie-desescalamiento: #D45222;
  --confia-serie-resolucion: #871342;

  /* Degradados */
  --confia-niebla: linear-gradient(180deg, #FFFFFF 0%, #F6F8FB 40%, #D9E1EE 78%, #BBCAE2 100%);
  --confia-niebla-alta: linear-gradient(180deg, #D9E1EE 0%, #F6F8FB 38%, #FFFFFF 100%);
  --confia-niebla-calida: linear-gradient(180deg, #FFFFFF 0%, #FFF9EE 45%, #FEEDCD 100%);
  --confia-grad-potente: linear-gradient(180deg, #E4032E 0%, #BB0226 100%);
  --confia-grad-noche: linear-gradient(180deg, #102C56 0%, #0B1E3C 100%);
  --confia-orbe-calma: radial-gradient(circle at 35% 30%, #FFFFFF 0%, #D9E1EE 28%, #5C81B8 62%, #1D509D 100%);
  --confia-orbe-escucha: radial-gradient(circle at 35% 30%, #FFFFFF 0%, #F8C7CD 28%, #E4032E 66%, #BB0226 100%);
  --confia-orbe-piensa: radial-gradient(circle at 35% 30%, #FFFFFF 0%, #FEEDCD 28%, #FAB62D 66%, #E6A729 100%);
  --confia-orbe-habla: radial-gradient(circle at 35% 30%, #FFFFFF 0%, #BBCAE2 24%, #1D509D 64%, #102C56 100%);

  /* Vidrio */
  --confia-vidrio-bg: rgba(255, 255, 255, 0.72);
  --confia-vidrio-borde: rgba(255, 255, 255, 0.65);
  --confia-vidrio-filtro: blur(20px) saturate(140%);

  /* Sombras */
  --confia-sombra-1: 0 1px 2px rgba(16, 44, 86, 0.06), 0 4px 12px rgba(16, 44, 86, 0.06);
  --confia-sombra-2: 0 2px 6px rgba(16, 44, 86, 0.06), 0 16px 40px rgba(29, 80, 157, 0.12);
  --confia-sombra-3: 0 24px 64px rgba(16, 44, 86, 0.18);
  --confia-glow-potente: 0 8px 24px rgba(228, 3, 46, 0.28), inset 0 1px 0 rgba(255, 255, 255, 0.25);
  --confia-glow-orbe: 0 0 48px 12px rgba(92, 129, 184, 0.35);

  /* Forma */
  --confia-radio-sm: 8px;
  --confia-radio-md: 14px;
  --confia-radio-lg: 20px;
  --confia-radio-xl: 28px;

  /* Movimiento */
  --confia-ease: cubic-bezier(0.2, 0, 0, 1);
  --confia-duration-fast: 120ms;
  --confia-duration-base: 240ms;
  --confia-duration-slow: 420ms;
  --confia-duration-breath: 4000ms;
}
```

### 18.2 Mapeo a Tailwind v4 (`@theme inline`)

Conserva los alias semánticos actuales (`bg-primary`, `text-ink`…) para que el código existente siga funcionando con los nuevos valores, y suma la escala completa.

```css
@theme inline {
  --font-marca: var(--font-museo-cond), "Barlow Semi Condensed", "Arial Narrow", sans-serif;
  --font-sans: var(--font-museo), var(--font-open-sans), system-ui, sans-serif;

  /* Escala */
  --color-azul-50: var(--confia-azul-50);   --color-azul-100: var(--confia-azul-100);
  --color-azul-200: var(--confia-azul-200); --color-azul-300: var(--confia-azul-300);
  --color-azul-400: var(--confia-azul-400); --color-azul-500: var(--confia-azul-500);
  --color-azul-700: var(--confia-azul-700); --color-azul-800: var(--confia-azul-800);
  --color-azul-900: var(--confia-azul-900); --color-azul-950: var(--confia-azul-950);
  --color-rojo-50: var(--confia-rojo-50);   --color-rojo-100: var(--confia-rojo-100);
  --color-rojo-600: var(--confia-rojo-600); --color-rojo-700: var(--confia-rojo-700);
  --color-rojo-800: var(--confia-rojo-800);
  --color-amarillo-50: var(--confia-amarillo-50);   --color-amarillo-100: var(--confia-amarillo-100);
  --color-amarillo-500: var(--confia-amarillo-500); --color-amarillo-600: var(--confia-amarillo-600);
  --color-gris-100: var(--confia-gris-100); --color-gris-200: var(--confia-gris-200);
  --color-gris-450: var(--confia-gris-450); --color-gris-600: var(--confia-gris-600);
  --color-gris-700: var(--confia-gris-700); --color-tinta: var(--confia-tinta);

  /* Alias semánticos (compatibles con los componentes actuales) */
  --color-canvas: var(--confia-canvas);
  --color-surface: var(--confia-blanco);
  --color-line: var(--confia-gris-200);
  --color-ink: var(--confia-tinta);
  --color-muted: var(--confia-gris-600);
  --color-primary: var(--confia-rojo-600);
  --color-primary-hover: var(--confia-rojo-700);
  --color-interactive: var(--confia-azul-700);
  --color-interactive-hover: var(--confia-azul-800);
  --color-interactive-soft: var(--confia-azul-100);
  --color-accent: var(--confia-amarillo-500);
  --color-accent-hover: var(--confia-amarillo-600);
  --color-night: var(--confia-azul-950);
  --color-positive: var(--confia-positivo);     --color-positive-bg: var(--confia-positivo-bg);
  --color-warning: var(--confia-intermedio);    --color-warning-bg: var(--confia-intermedio-bg);
  --color-critical: var(--confia-critico);      --color-critical-bg: var(--confia-critico-bg);

  --radius-sm: var(--confia-radio-sm);
  --radius-md: var(--confia-radio-md);
  --radius-lg: var(--confia-radio-lg);
  --radius-xl: var(--confia-radio-xl);

  --shadow-card: var(--confia-sombra-2);
  --shadow-raised: var(--confia-sombra-2);
  --shadow-pop: var(--confia-sombra-3);

  --ease-confia: var(--confia-ease);
}
```

---

## 19. Qué cambia respecto al sistema actual

| Aspecto | Actual (`globals.css` / `PROMPT-FIGMA.md`) | Nuevo |
| :--- | :--- | :--- |
| Rojo | `#E3272A` | **`#E4032E`** (manual, Pantone 185 C) |
| Amarillo | `#F9D248` | **`#FAB62D`** (manual, Pantone 1235 C) |
| Azul | `#225495` | **`#1D509D`** (manual, pág. 11) |
| Texto | `#000000` | **`#1D1E1C`** (manual) |
| Tipografía | Jost + Open Sans | **Museo Sans Condensed** (sustituto: Barlow Semi Condensed) + Museo Sans / Open Sans |
| Titulares | Jost con peso variable | Dos registros: marca (900) y voz (500) |
| Fondo | `#F4F4F4` plano | `canvas #F4F6FA` + `niebla` en las vistas conversacionales |
| Botón primario | Rojo plano, radio 6 px | Píldora `grad-potente` con glow |
| Radios | Máximo 20 px en superficies | 20 / 28 px en contenedores y píldora en todo lo táctil |
| Sombras | Neutras `rgba(16,24,40,…)` | Teñidas de azul; glow rojo solo en el primario |
| Chat | Servidor en azul a la derecha, ciudadano en blanco a la izquierda | Servidor en `azul-100` y agente en **tarjeta noche** |
| Header | Escudo sobre placa amarilla | Lockup oficial sobre blanco (la placa amarilla no está en el manual) |
| Orbe | Partículas, sin reacción al audio | Cuatro estados de color con **reacción a la voz**, ondas y asentimiento |
| Iconos | Radix 15 px | Lucide 1.5 px, de 16 a 24 px |

---

## 20. Checklist de revisión (PRs de frontend)

- [ ] ¿Los colores de marca son exactamente `#E4032E`, `#FAB62D` y `#1D509D`?
- [ ] ¿Hay un solo foco, un solo botón primario rojo, como máximo una tarjeta roja sólida y un solo amarillo en la vista?
- [ ] (v2) ¿El fondo es la niebla roja clara y no un rojo sólido de página?
- [ ] ¿Todo texto usa un par de §5.9? ¿Ningún texto blanco sobre amarillo ni sobre `azul-500`?
- [ ] ¿Los titulares usan el registro correcto (marca 900 o voz 500)?
- [ ] ¿Lo táctil es píldora y mide al menos 44 px?
- [ ] ¿Las sombras están teñidas (ninguna `rgba(0,0,0,…)`) y el vidrio tiene fallback?
- [ ] ¿El logo es el SVG oficial, sobre blanco o color plano, con área de reserva y 100 px de ancho o más?
- [ ] ¿El orbe reacciona a la voz, muestra ondas y asiente, y su estado también se anuncia con texto?
- [ ] ¿El micrófono se cierra (pistas detenidas) al salir de *escuchando*?
- [ ] ¿Los subtítulos del agente están visibles y todo funciona por texto?
- [ ] ¿Funciona con `prefers-reduced-motion`?
- [ ] ¿Usa un solo set de iconos (Lucide, 1.5 px)?

---

---

## 21. Cambios de la versión 2 (13 de diciembre de 2026)

Decididos por el equipo de frontend a partir de los mockups «ConfIA · Mockups Niebla Bogotá».

| Tema | v1 | v2 |
| :--- | :--- | :--- |
| Color principal | Azul `#1D509D` (estructura) | **Rojo Bogotá `#E4032E`**: acciones, navegación activa, chips seleccionados, aro, cifras clave y brecha prioritaria |
| Fondo | `niebla` azul | **`niebla-roja` clara** (blanco → `#FFF7F8` → `#FDEDF0` → `#F8C7CD`). Nunca rojo sólido de página: se ve pesado |
| Azul | Color de estructura | Acento: tarjetas noche del ciudadano, serie «Empatía» y foco visible |
| Rojo del repo | `#E3272A` (#94) | `#E4032E`, el oficial del manual |
| Símbolo del agente | Orbe de vidrio con degradados | **Aro de partículas** (`ParticleOrb`), en rojo sobre fondo claro (§12.2) |
| Exclusividad del rojo | Un solo elemento rojo sólido por vista | Un botón primario rojo, una tarjeta roja sólida (brecha) y elementos rojos pequeños sin límite |
| Turno del usuario | Tarjeta `azul-100` | Tarjeta blanca con borde `rojo-100` |
| Brecha prioritaria | Tarjeta noche con titular amarillo | Tarjeta de rojo sólido con texto blanco |
| Micro-hábito | Borde izquierdo amarillo | Ícono circular amarillo, sin borde lateral |
| Sombras | Teñidas de azul | Teñidas de rojo (`rgba(187,2,38,…)`) |
| Header | Blanco | Blanco (sin cambio), con «IA» del wordmark en `rojo-600` |

### Fuentes

- Referencia visual: [Aclik — AI Chatbot Mobile App, Mehbubur Rahman (Dribbble)](https://dribbble.com/shots/26067913-Aclik-AI-Chatbot-Mobile-App).
- *Manual de uso de Marca Ciudad «Bogotá»*, actualización de octubre de 2024, Alcaldía Mayor de Bogotá (copia local entregada por el equipo). Colores en la pág. 16, tamaño mínimo en la pág. 19, usos incorrectos en las págs. 22 y 27, sistema de la «A» en las págs. 23–25 y patrón en las págs. 28–29. Los HEX y la tipografía se extrajeron de los vectores y fuentes incrustadas del PDF.
- [Manual de uso de Marca Ciudad Bogotá (bogota.gov.co)](https://bogota.gov.co/sites/default/files/2026-09/manual-de-uso-de-marca-ciudad-bogota.pdf).
- Resolución 1519 de 2020, MinTIC: estándares de accesibilidad (WCAG 2.1 AA) y de publicación para sitios web de entidades públicas.
- Ley 1581 de 2012: protección de datos personales.
