# Prompt Maestro para Figma — ConfIA (GovTech Hackathon 2026)

> **Para qué sirve:** Copia y pega el **Prompt Maestro** de abajo directamente en **Figma AI / Figma Make** (o en tu asistente de diseño) para generar las **5 pantallas/estados** (incluyendo `/login` + acceso demo y el header autenticado por rol) de **ConfIA** con estética cívica sobria (**GOV.UK + Linear**) y alineación exacta con los contratos de la API (`src/lib/schemas.ts`).

---

## Sistema Visual Obligatorio (Tokens Exactos)

| Token | Valor exacto | Uso |
| :--- | :--- | :--- |
| **Fondo general** | `#F8FAFC` | Canvas principal de la aplicación |
| **Superficie / Cards** | `#FFFFFF` con borde `1px solid #E2E8F0` | Paneles, tablas, formularios (prohibido anidar cards dentro de cards) |
| **Texto primario / secundario** | `#0F172A` / `#475569` | Títulos, párrafos, etiquetas |
| **Acento primario** | `#1E3A8A` (hover `#1E40AF`) | Botón primario, rol activo, eje *Empatía* |
| **Detalle cívico / énfasis** | `#D97706` | Botón destacado *Finalizar y Evaluar* (turno 3–4), tarjeta Micro-hábito |
| **Semántica Positivo (`>= 7.5`)** | `#059669` texto / `#ECFDF5` fondo | Puntaje sólido, sin alerta, botón *Publicar escenario* |
| **Semántica Intermedio (`5.0–7.4`)** | `#D97706` texto / `#FFFBEB` fondo | En desarrollo, tensión media, brecha prioritaria |
| **Semántica Crítico (`< 5.0` o alerta `>= 0.6`)** | `#DC2626` texto / `#FEF2F2` fondo | Brecha crítica, alerta activa, micrófono grabando |
| **Tipografía** | `Plus Jakarta Sans` + `tabular-nums` | Obligatorio `tabular-nums` en puntajes, KPIs y contadores |

---

## Prompt Maestro para Copiar y Pegar en Figma

```text
Diseña la interfaz web completa (desktop 1440px + responsive móvil 390px) de "ConfIA — Gimnasio Diario de Cuidadores de la Confianza" para la Secretaría General de la Alcaldía Mayor de Bogotá (GovTech Hackathon 2026).

ESTÉTICA Y REGLAS ESTRICTAS:
- Estilo cívico institucional sobrio inspirado en GOV.UK + Linear: máxima claridad editorial, cero gradientes neón, cero sombras pesadas y CERO cards anidadas dentro de otras cards.
- Tipografía: Plus Jakarta Sans, usando tabular-nums obligatorio en todos los puntajes, contadores de turnos, KPIs y tablas.
- Paleta exacta: fondo #F8FAFC, superficies #FFFFFF con borde 1px #E2E8F0, texto #0F172A y #475569, acento primario #1E3A8A, énfasis cívico #D97706, estados semánticos #059669/#ECFDF5 (sólido >= 7.5), #D97706/#FFFBEB (intermedio 5.0-7.4) y #DC2626/#FEF2F2 (crítico < 5.0 o alerta >= 0.6).
- Privacidad por diseño (Ley 1581 de 2012): el login solicita documento de identidad (6 a 10 dígitos) y contraseña, pero advierte explícitamente que el documento se protege con hash criptográfico irreversible y nunca se muestra en tableros ni exportaciones. No pedir correos ni teléfonos.

ESTRUCTURA GLOBAL EN VISTAS AUTENTICADAS (Frames 1–4):
- Header blanco con borde inferior #E2E8F0:
  - Izquierda: ícono institucional de escudo en #1E3A8A, título "ConfIA", pill "Cuidadores de la Confianza" y subtítulo "Secretaría General · Alcaldía Mayor de Bogotá".
  - Derecha (sin selector libre de rol): badge/pill con el rol y entidad autenticados (ej. "Servidor Público · Red CADE", "Líder de Entidad · Hábitat" o "Alcaldía de Bogotá"), nombre visible del usuario y botón discreto "Cerrar sesión".
- Footer discreto recordando Manual de Servicio v3 (Directiva 010 de 2025) y "Privacidad por diseño (Ley 1581 de 2012): documento protegido por hash; tablero 100 % agregado".

DISEÑA 5 PANTALLAS / ESTADOS EN FRAMES SEPARADOS:

0) FRAME 0 — "/login" (Acceso y Registro Seguro por Rol):
Layout limpio centrado sobre fondo #F8FAFC (sin header de app o solo marca ConfIA arriba):
- Card principal blanca (max-width 480px, borde 1px #E2E8F0):
  - Encabezado institucional: escudo #1E3A8A, "ConfIA · Cuidadores de la Confianza", subtítulo "Ingreso seguro para servidores y líderes de entidad".
  - Selector de 2 pestañas: "Iniciar sesión" (activa) y "Crear cuenta".
  - En pestaña "Iniciar sesión":
    - Input "Documento de identidad" (6 a 10 dígitos, placeholder "Ej. 1020304050", sin puntos ni espacios).
    - Input "Contraseña" (mín. 8 caracteres).
    - Botón primario ancho completo (#1E3A8A): "Ingresar".
  - En pestaña "Crear cuenta" (mostrar también un mini-frame o estado de esta pestaña):
    - "Documento de identidad" (6–10 dígitos), "Contraseña" (mín. 8 caracteres, al menos 1 letra y 1 número), "Confirmar contraseña", "Nombre visible / Alias", select "Entidad distrital" (Red CADE, Alcaldías Locales, Secretaría del Hábitat), select "Rol" (Servidor Público, Líder de Entidad, Alcaldía de Bogotá), input "Código institucional de entidad (opcional)" (ej. CADE-2026) y checkbox obligatorio "Autorizo tratamiento bajo Ley 1581 de 2012 (documento almacenado únicamente como hash irreversible)".
  - Aviso discreto de privacidad en #F8FAFC con ícono candado: "Tu documento se valida y guarda como hash criptográfico (HMAC-SHA256); jamás aparece en el tablero de impacto."
  - Bloque inferior "Acceso rápido para demo / jurado" con 3 botones secundarios en fila/columna que llenan credenciales demo de 1 clic:
    1. "Demo Servidor Público (Red CADE)" -> entra a /
    2. "Demo Líder de Entidad (Hábitat)" -> entra a /entidades
    3. "Demo Alcaldía de Bogotá" -> entra a /impacto

1) FRAME 1 — "/" (Rol: Servidor Público · Cabina de Micro-Práctica):
Layout de 12 columnas (4 izquierda / 8 derecha):
- Columna izquierda (2 bloques limpios con borde 1px #E2E8F0):
  a) Configuración: título "Cabina de Micro-Práctica (2 min)", select "Entidad distrital" (ej. Red CADE (SuperCADE), Alcaldías Locales, Secretaría Distrital del Hábitat), select "Escenario de ventanilla" (ej. "Persona mayor con devolución de documentos en SuperCADE"), input "Alias de práctica (sin cédula ni correo)" prellenado con el alias del usuario autenticado (ej. "Camila Rojas — Red CADE").
  b) Contexto del Caso: resumen del trámite, perfil del ciudadano ("Don Álvaro Restrepo, 72 años, pensionado...") y lista numerada 1-2-3 con "Puntos clave del protocolo".
- Columna derecha (Cabina conversacional):
  - Barra superior: badge "Turnos servidor: 2 / 4" (tabular-nums), badge de tensión ("Tensión: Alta / Media / Calma"), botón toggle "Voz activa / Silencio" y botón "Finalizar y Evaluar" (resaltado en #D97706 a partir del turno 3).
  - Área de chat: mensaje 0 siempre del ciudadano ("Buenos días, sumercé. Ya es la segunda vez que me devuelven estos papeles..."), alternando burbujas del servidor (fondo #1E3A8A, texto blanco, alineadas a la derecha) y del ciudadano (fondo #F8FAFC con borde #E2E8F0, alineadas a la izquierda). Máximo 3-4 turnos.
  - Barra inferior de entrada: botón manual push-to-talk "Hablar / Detener" (con punto rojo pulsante cuando escucha en es-CO), input editable con el texto dictado o escrito, y botón primario "Enviar" (#1E3A8A).

2) FRAME 2 — "/" Estado Post-Evaluación (Reporte del Evaluador de Confianza):
Sustituye la cabina tras pulsar "Finalizar y Evaluar":
- Cabecera del reporte: badge "Evaluador: Gemini (Calibrado)", contexto "Red CADE (SuperCADE) · Camila Rojas — Red CADE", título "Resultado de Micro-Práctica", resumen de 1-2 frases, caja "Puntaje Global: 8.4 / 10" con pill verde "Sólido" y botón "Nueva práctica".
- Grid de 4 tarjetas (1 fila en desktop): los 4 Ejes del Modelo de Servicio (FT-177 · Manual v3):
  1. "EJE CONTENER · Empatía" (8.5)
  2. "EJE HACER · Claridad" (8.2)
  3. "EJE REACCIONAR · Desescalamiento" (8.4)
  4. "EJE SOLUCIONAR · Resolución P2.9" (8.5)
  Cada tarjeta muestra eje, puntaje tabular-nums, barra de progreso semántica y descripción breve.
- Fila de 2 alertas binarias (umbral >= 0.6):
  1. "Alerta tono defensivo (p = 0.12)" en verde #ECFDF5 cuando está inactiva o rojo #FEF2F2 si se activa.
  2. "Alerta confirmación P2.9 / ruta clara (p = 0.14)".
- Tabla "Lo que dijiste vs. Cómo decirlo mejor": 3 columnas ("Lo que dijiste", "Cómo decirlo mejor", "Por qué funciona") con citas reales de la sesión.
- Banner inferior en #FFFBEB con borde #FDE68A: "Micro-hábito para tu próxima atención" con 1 recomendación práctica de <= 18 palabras.

3) FRAME 3 — "/entidades" (Rol: Líder de Entidad · Fábrica Autónoma de Escenarios):
- Banner superior con título "Fábrica Autónoma de Escenarios por Entidad", subtítulo explicando generación en 30 s desde URL oficial (Firecrawl, máx. 7.000 caracteres) o texto de protocolo, y pill "Rol: Líder de Entidad".
- Layout 5 / 7 columnas:
  - Izquierda (Formulario generador): select "Entidad responsable", selector binario "URL oficial (Firecrawl)" vs "Texto de protocolo", input URL (ej. https://www.habitatbogota.gov.co/) o textarea de protocolo, y botón primario ancho completo "Generar borrador de escenario".
  - Derecha (Vista previa editable): badge "Origen: firecrawl / text", campos editables para "Título del escenario", "Contexto del trámite", "Perfil del ciudadano simulado", "Frase inicial hablada (Mensaje 0)", 3 inputs editables para "3 Puntos clave del protocolo", y botón verde (#059669) "Publicar escenario". Incluir también diseño de estado vacío antes de generar.

4) FRAME 4 — "/impacto" (Rol: Alcaldía de Bogotá · Tablero de Evolución en Vivo):
- Cabecera: título "Tablero de Evolución — Cuidadores de la Confianza", subtítulo sobre medición objetiva superando encuestas saturadas (97,7 %), y botón "Actualizar sin caché".
- Banner destacado superior con borde azul #1E3A8A: "Última práctica registrada" mostrando alias del servidor, entidad, escenario, puntaje "/ 10" y motor ("Gemini").
- Grid de 4 tarjetas KPI (tabular-nums):
  1. "Sesiones evaluadas": 29 ("4 semanas (Semana 4 activa)")
  2. "Promedio distrital": 7.1 / 10 ("Calibrado en 4 ejes FT-177")
  3. "Entidades priorizadas": 3 ("Red CADE · Alcaldías · Hábitat")
  4. "Tasa de alertas (>= 0.6)": 21% ("Tono defensivo o sin ruta P2.9")
- Layout 8 / 4 columnas:
  - Izquierda: gráfica de líneas de 4 semanas ("Semana 1", "Semana 2", "Semana 3", "Semana 4" liviana) con 4 series (Empatía #1E3A8A, Claridad #059669, Tensión #D97706, Resolución P2.9 #0F172A) en escala 1 a 10.
  - Derecha: tarjeta ámbar (#FFFBEB) "Brecha prioritaria detectada" destacando la entidad y competencia con menor promedio (ej. Secretaría Distrital del Hábitat · Eje Solucionar: Resolución P2.9) y nota de cumplimiento Ley 1581 de 2012.
- Parte inferior: tabla "Comparativa entre entidades priorizadas (FT-177)" con columnas Entidad, Sesiones, Empatía, Claridad, Tensión, Resolución P2.9, Promedio y Alertas para:
  1. Red CADE (SuperCADE)
  2. Alcaldías Locales
  3. Secretaría Distrital del Hábitat
```

---

## Mapeo Rápido de APIs para Implementación Frontend

Cuando pases el diseño de Figma a código React/Tailwind en Next.js, conecta únicamente estos contratos definidos en [`src/lib/schemas.ts`](../src/lib/schemas.ts):

| Pantalla / Acción | Endpoint | Método | Regla obligatoria |
| :--- | :--- | :--- | :--- |
| Ingresar con documento + contraseña (o demo) | `/api/auth/login` *(planificado)* | `POST` | Valida documento (6–10 dígitos); setea cookie `HttpOnly` y redirige según rol |
| Registrar cuenta con documento + código opcional | `/api/auth/register` *(planificado)* | `POST` | Documento hasheado (`HMAC-SHA256`), contraseña `scrypt`, nunca texto plano |
| Obtener sesión activa / cerrar sesión | `/api/auth/me`, `/api/auth/logout` *(planificado)* | `GET` / `POST` | Header muestra rol/entidad autenticado + botón *Cerrar sesión* |
| Cargar entidades y escenarios en `/` y `/entidades` | `/api/entities` | `GET` | Usar `cache: "no-store"` |
| Enviar turno del servidor y recibir respuesta del ciudadano | `/api/chat` | `POST` | Validar con `ChatRequestSchema` / `ChatResponseSchema`; cancelar TTS antes de hablar |
| Finalizar entrevista (turno 3–4) y obtener reporte | `/api/evaluate` | `POST` | Soportar `feedback.degraded === true` sin ocultar los 4 puntajes |
| Generar borrador desde URL (Firecrawl) o texto | `/api/scenarios/generate` | `POST` | Permitir editar todo antes de publicar; ofrecer modo texto si falla URL |
| Publicar nuevo escenario en PostgreSQL | `/api/scenarios` | `POST` | Confirmar creación (`201`) y reflejarlo en `/` |
| Cargar métricas, banner y gráfica en `/impacto` | `/api/dashboard` | `GET` | Usar `cache: "no-store"` y botón manual de recarga |
