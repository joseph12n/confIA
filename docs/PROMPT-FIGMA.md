# Prompt Maestro para Figma — ConfIA (GovTech Hackathon 2026)

> **Para qué sirve:** Copia y pega el **Prompt Maestro** de abajo directamente en **Figma AI / Figma Make** (o en tu asistente de diseño) para generar las vistas de **ConfIA** con la **Marca Ciudad Bogotá** (Manual de Marca, noviembre 2025), la distribución de referencia **Invo** para el tablero y una cabina de micro-práctica con mecánicas tipo **Duolingo**. La implementación en código vive en `src/app/**`, `src/components/ui/*` y `src/components/motion/*`; los tokens exactos están en `src/app/globals.css`.

---

## Sistema Visual Obligatorio (Tokens Exactos)

| Token | Valor exacto | Uso |
| :--- | :--- | :--- |
| **Fondo general** | `#F4F4F4` | Canvas de la aplicación |
| **Superficie / Cards** | `#FFFFFF`, borde `1px solid #E4E6EA`, radio `14px`, sombra suave `0 1px 2px rgba(16,24,40,.04), 0 8px 24px rgba(16,24,40,.06)` | Tarjetas, paneles, tablas |
| **Texto primario / secundario** | `#000000` / `#595A5C` | Títulos, párrafos, etiquetas |
| **Marca y CTA principal** | `#E3272A` (hover `#C90B00`) | Botón primario, acentos de marca |
| **Interacción y datos** | `#225495` (hover `#1A4070`) | Foco, enlaces, navegación activa, eje de gráficas |
| **Destaque** | `#F9D248` | Botón *Finalizar y Evaluar* listo, micro-hábito, marca del header |
| **Reparto de color 60-30-10** | Rojo `#E3272A` ≈60 % (header, paneles laterales, marco) · neutros ≈30 % (tarjetas y áreas de trabajo) · azul + amarillo ≈10 % (acentos) | El texto extenso siempre sobre blanco; sobre rojo, texto blanco o negro con contraste AA |
| **Semántica Positivo (`>= 7.5`)** | `#1F7A4D` texto / `#E6F4EC` fondo | Puntaje sólido, sin alerta, *Publicar escenario* |
| **Semántica Intermedio (`5.0–7.4`)** | `#8A5A00` texto / `#FDF3D3` fondo | En desarrollo, tensión media, brecha prioritaria |
| **Semántica Crítico (`< 5.0` o alerta `>= 0.6`)** | `#C90B00` texto / `#FBE9E9` fondo | Brecha crítica, alerta activa, micrófono grabando |
| **Radios** | `6px` controles · `10px` · `14px` tarjetas · `20px` paneles grandes · `full` pills | Nunca radios mayores a 20px en superficies |
| **Sombras** | `shadow-card`, `shadow-raised`, `shadow-pop` | Suaves y difusas; prohibidas sombras duras o negras |
| **Movimiento** | `cubic-bezier(0.2, 0, 0, 1)` · 120/240/420 ms | Entradas fade + 12–16 px, stagger 40–60 ms, respeta `prefers-reduced-motion` |
| **Tipografía** | `Open Sans` (texto y datos) + `Jost` (titulares) | `tabular-nums` + lining obligatorio en puntajes, KPIs y contadores |
| **Iconografía** | `@radix-ui/react-icons` 15×15 | `currentColor`; prohibidos emojis como iconos |

---

## Prompt Maestro para Copiar y Pegar en Figma

```text
Diseña la interfaz web completa (desktop 1440px + tablet 768px + móvil 390px) de "ConfIA — Gimnasio Diario de Cuidadores de la Confianza" para la Secretaría General de la Alcaldía Mayor de Bogotá (GovTech Hackathon 2026).

ESTÉTICA Y REGLAS ESTRICTAS:
- Identidad oficial de la Marca Ciudad Bogotá (Manual de Marca, noviembre 2025): rojo #E3272A como color de marca y acción, azul #225495 para interacción, navegación activa y datos, amarillo #F9D248 para destaque y negro #000000 para texto. Neutros: fondo #F4F4F4, superficie #FFFFFF, borde #E4E6EA, texto secundario #595A5C.
- Reparto de color 60-30-10: rojo #E3272A dominante (~60%) en header, paneles laterales y marco de página; neutros (~30%) en tarjetas y áreas de trabajo; azul #225495 y amarillo #F9D248 (~10%) solo como acentos. El texto largo siempre sobre blanco; sobre rojo, texto blanco o negro con contraste AA.
- Forma tipo Invo: tarjetas redondeadas (14px) con sombra suave y borde casi imperceptible; pills redondeados para estados; botones con radio 6px. Cero gradientes neón, cero sombras duras.
- Tipografía: Open Sans para texto, datos y controles; Jost (geométrica tipo Futura) para titulares y cifras grandes. tabular-nums en todos los puntajes, contadores de turnos, KPIs y tablas. Negrita solo para énfasis; mayúsculas solo en eyebrows pequeños.
- Iconos: Radix Icons 15×15 en currentColor. Cero emojis.
- Movimiento sobrio: curva cubic-bezier(0.2, 0, 0, 1), duraciones 120/240/420 ms, entradas fade + 12–16 px, cascadas de 40–60 ms. Todo debe verse bien con prefers-reduced-motion (el orbe pasa a una versión estática).
- Privacidad por diseño (Ley 1581 de 2012): el acceso por defecto es anónimo (cookie opaca participant_key). El login por documento (#52/#54) es un respaldo para la demo: el documento solo se almacena como hash HMAC-SHA256 y nunca aparece en tableros ni exportaciones.

ESTRUCTURA GLOBAL:
- Header superior fijo, fondo rojo #E3272A, borde inferior #C90B00, 64px de alto, con texto blanco:
  - Izquierda: escudo de marca sobre placa amarilla #F9D248 (radio 10px) + wordmark "ConfIA" en Jost + subtítulo "Cuidadores de la Confianza · Alcaldía de Bogotá".
  - Derecha: navegación por rol con píldora activa amarilla #F9D248 y texto negro sobre navegación blanca: "Servidor Público", "Líder de Entidad", "Alcaldía de Bogotá". En móvil, carrusel horizontal sin barra visible.
- Footer discreto sobre blanco: Manual de Servicio v3 (Directiva 010 de 2025) y "Privacidad por diseño (Ley 1581 de 2012)".
- El main es full-bleed: cada vista define su propio ancho.

DISEÑA 5 PANTALLAS / ESTADOS EN FRAMES SEPARADOS:

1) FRAME 1 — "/" (Rol: Servidor Público · Cabina de Micro-Práctica) — PANTALLA DIVIDIDA:
- Ocupa el alto completo de la ventana (menos header) sobre fondo rojo #E3272A. Dos columnas: izquierda 400px (configuración + contexto del caso, con marco rojo y tarjetas blancas) y derecha flexible (cabina conversacional con área de trabajo blanca sobre el marco rojo).
- Columna izquierda, ocultable con un botón de colapso (icono de panel) en el borde; al ocultarse, la columna se desliza con una animación suave de 240 ms y la cabina ocupa todo el ancho. En móvil, la columna es un drawer a pantalla completa.
  a) Configuración: select "Entidad distrital", select "Escenario de ventanilla", input "Alias de práctica (sin cédula ni correo)" con labels visibles y ayudas breves.
  b) Contexto del Caso: resumen del trámite, perfil del ciudadano ("Don Álvaro Restrepo, 72 años, pensionado...") y lista numerada 1-2-3 con "Puntos clave del protocolo".
- Columna derecha (cabina interactiva):
  - Barra superior: barra de progreso por turnos tipo lección (4 segmentos) con contador "Turnos 2 / 4", badge de tensión ("Calma" verde / "Media" ámbar / "Alta" roja con punto pulsante), toggle "Voz activa / Silencio" y botón "Finalizar y Evaluar" (rojo; pasa a amarillo #F9D248 con texto negro a partir del turno 3).
  - Orbe de partículas en el centro superior de la cabina: representa el estado del agente (calma = azul tenue y respiración lenta; escuchando = anillo rojo pulsante; pensando = partículas orbitando en amarillo; hablando = onda amplia en azul). Con prefers-reduced-motion, el orbe es un círculo estático con el color del estado.
  - Área de chat en tarjeta blanca sobre el marco rojo: mensaje 0 del ciudadano ("Buenos días, sumercé. Ya es la segunda vez que me devuelven estos papeles..."), burbujas del servidor en azul #225495 con texto blanco a la derecha y del ciudadano en blanco con borde #E4E6EA a la izquierda (radio 10px). Máximo 4 turnos.
  - Barra inferior: botón push-to-talk "Hablar / Detener" (rojo con punto pulsante cuando escucha en es-CO), input editable y botón primario "Enviar".
  - Estados: carga con skeletons, error en banner rojo claro, estado vacío cuando no hay escenario.

2) FRAME 2 — "/" Estado Post-Evaluación (Reporte del Evaluador de Confianza):
- Cabecera en dos columnas: izquierda con badges "Evaluador: Gemini (Calibrado)" y contexto, título "Resultado de la micro-práctica" y resumen; derecha con "Puntaje global" grande en tabular-nums (count-up), pill semántica ("Sólido" verde) y botón "Nueva práctica".
- Tira de 4 tarjetas (1 fila en desktop) con los 4 Ejes del Modelo de Servicio (FT-177 · Manual v3): "EJE CONTENER · Empatía" (8.5), "EJE HACER · Claridad" (8.2), "EJE REACCIONAR · Desescalamiento" (8.4), "EJE SOLUCIONAR · Resolución P2.9" (8.5). Cada una con puntaje tabular-nums y barra de progreso semántica animada.
- Fila de 2 alertas binarias (umbral >= 0.6): "Alerta tono defensivo (p = 0.12)" y "Alerta confirmación P2.9 / ruta clara (p = 0.14)"; verde #E6F4EC si inactivas, rojo #FBE9E9 si activas.
- Tabla "Lo que dijiste vs. Cómo decirlo mejor": 3 columnas ("Lo que dijiste", "Cómo decirlo mejor", "Por qué funciona").
- Banner de micro-hábito (fondo amarillo #F9D248 al 20 %, borde #F9D248): "Micro-hábito para tu próxima atención" con 1 recomendación de <= 18 palabras.
- Cuando el coach cualitativo degradó (feedback.degraded), aviso claro sin ocultar los 4 puntajes.

3) FRAME 3 — "/entidades" (Rol: Líder de Entidad · Fábrica Autónoma de Escenarios) — PANTALLA DIVIDIDA:
- Misma mecánica de columnas que la cabina: izquierda 400px ocultable con animación suave, derecha flexible.
- Izquierda "Paso 1 · Origen del protocolo": select de entidad, control segmentado "URL oficial" vs "Texto", input URL o textarea de protocolo y botón primario ancho completo "Generar borrador de escenario".
- Derecha "Paso 2 · Ajusta y publica": estado vacío con icono y explicación; al generar, badge "Origen: firecrawl / text", campos editables "Título del escenario", "Contexto del trámite", "Perfil del ciudadano simulado", "Frase inicial hablada (Mensaje 0)", 3 inputs numerados de "Puntos clave del protocolo" y botón verde "Publicar escenario".

4) FRAME 4 — "/impacto" (Rol: Alcaldía de Bogotá · Tablero en vivo) — PANTALLA COMPLETA, DISTRIBUCIÓN INVO:
- Sidebar izquierdo de secciones (Resumen, Entidades, Brechas, Línea base 2026, Privacidad) con la sección activa en píldora azul.
- Barra superior del tablero: título "Impacto y brechas de confianza", badge "En vivo", botón "Actualizar datos" y hora de actualización en tabular-nums.
- Tira de KPIs: una sola tarjeta blanca con 4 celdas separadas por divisores verticales (icono en círculo de color + label, cifra grande en Jost tabular-nums y pill de variación): "Sesiones evaluadas", "Promedio de entidades piloto", "Entidades piloto", "Tasa de alertas (>= 0.6)". Debajo, 2 celdas de hábito (participantes y retorno) que se ocultan cuando hay menos de 5 participantes, con la nota "Oculto por privacidad".
- Fila principal 8 / 4: izquierda, tarjeta con la gráfica de líneas de 4 semanas ("Semana 1" a "Semana 4") y 4 series (Empatía #225495, Claridad #1F7A4D, Tensión #8A5A00, Resolución P2.9 #000000) en escala 1 a 10; derecha, tarjeta de acento en azul #225495 con la "Brecha prioritaria detectada" (entidad, eje, promedio y recomendación) y nota de Ley 1581.
- Fila inferior: tarjeta "Última práctica registrada" con barra roja a la izquierda (alias, entidad, escenario, puntaje / 10 y motor) y tabla "Comparativa entre entidades priorizadas (FT-177)" con pills de estado en la columna de alertas.

5) FRAME 5 — "/login" (Respaldo #52/#54):
- Pantalla dividida: izquierda panel de marca en azul #225495 con el escudo, el propósito y la nota de privacidad; derecha formulario centrado con "Documento" (6–10 dígitos) y "Contraseña", mensajes de error claros, botón primario "Iniciar sesión" y enlace para volver a la práctica anónima.
- Si mustChangePassword es true: banner ámbar no bloqueante recommending cambiar la contraseña, con modal de cambio.
- Panel de progreso personal en "/": tarjeta compacta con prácticas realizadas, promedio propio, racha y Puntos de Confianza (sin rankings de otros servidores).
```

---

## Mapeo Rápido de APIs para Implementación Frontend

Cuando pases el diseño de Figma a código React/Tailwind en Next.js, conecta únicamente estos contratos definidos en [`src/lib/schemas.ts`](../src/lib/schemas.ts):

| Pantalla / Acción | Endpoint | Método | Regla obligatoria |
| :--- | :--- | :--- | :--- |
| Cargar entidades y escenarios en `/` y `/entidades` | `/api/entities` | `GET` | Usar `cache: "no-store"` |
| Enviar turno del servidor y recibir respuesta del ciudadano | `/api/chat` | `POST` | Validar con `ChatRequestSchema` / `ChatResponseSchema`; cancelar TTS antes de hablar |
| Finalizar entrevista (turno 3–4) y obtener reporte | `/api/evaluate` | `POST` | Soportar `feedback.degraded === true` sin ocultar los 4 puntajes |
| Generar borrador desde URL (Firecrawl) o texto | `/api/scenarios/generate` | `POST` | Permitir editar todo antes de publicar; ofrecer modo texto si falla URL |
| Publicar nuevo escenario en PostgreSQL | `/api/scenarios` | `POST` | Confirmar creación (`201`) y reflejarlo en `/` |
| Cargar métricas, banner y gráfica en `/impacto` | `/api/dashboard` | `GET` | Usar `cache: "no-store"` y botón manual de recarga |
| Iniciar sesión con documento y contraseña | `/api/auth/login` | `POST` | El documento solo viaja al backend; nunca se muestra en la UI |
| Consultar sesión actual | `/api/auth/me` | `GET` | `cache: "no-store"`; sin sesión, la práctica anónima sigue operativa |
| Cambiar contraseña autogenerada | `/api/auth/change-password` | `POST` | Al completarse, limpiar el banner de contraseña temporal |
| Cerrar sesión | `/api/auth/logout` | `POST` | Cancelar TTS antes de redirigir |
| Progreso y puntos personales | `/api/me/progress` | `GET` | Solo datos propios; sin rankings ni puntajes de otros servidores |
