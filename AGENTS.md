# AGENTS.md — Contexto Canónico para Agentes de IA en ConfIA

Este archivo define las reglas arquitectónicas, visuales, de propiedad de archivos y de flujo Git para cualquier asistente (Antigravity, Codex, OpenCode, Claude Code) que trabaje en **ConfIA** durante la **GovTech Hackathon 2026**.

> **Decisión vigente (#34 + #52/#54, dic-2026):** el respaldo anónimo
> (`participant_key` vía cookie opaca `confia_pid`, sin PII ni privilegios)
> sigue vigente y operativo. Adicionalmente, el dueño autorizó para la demo un
> **login básico con JWT (`HS256`)** (**#52** / **#54**) por documento
> (`document_hash` `HMAC-SHA256`, nunca texto plano) y contraseña aprovisionada
> únicamente por script (`scrypt`, con alertas no bloqueantes para cambiarla),
> con el fin de seccionar usuarios y mostrar métricas/puntos personales en su
> entorno privado. `/impacto` mantiene estrictamente agregados por entidad sin
> PII ni rankings individuales; el SSO institucional queda para evolución
> post-hackathon.

---

## 0. Contexto oficial y necesidades (leer antes de codificar)

Antes de proponer o implementar cualquier cambio:

1. Lee [`docs/CONTEXTO-MAESTRO.md`](docs/CONTEXTO-MAESTRO.md) — problema oficial, necesidades **N1–N13**, matriz de trazabilidad necesidad → feature → criterio de aceptación, métricas y límites.
2. Consulta [`docs/insumos-hackaton-govtech.md`](docs/insumos-hackaton-govtech.md) cuando necesites la evidencia completa (FT-177 2025, consolidado 2026, Manual v3, encuestas SEP 2026, seguimiento Cuidadores 2026).
3. Si una propuesta no se puede mapear a una necesidad del contexto maestro, está fuera de alcance. Si contradice el Manual v3 o la Ley 1581, se rechaza.

**Regla de oro:** no inventar datos, entidades, métricas ni estándares de servicio. Todo dato oficial va referenciado; los agregados aproximados se declaran como tales.

---

## 1. Propósito del Producto (Solo MVP de 24h)

**ConfIA** es el *Gimnasio Diario de Cuidadores de la Confianza* para la Secretaría General de la Alcaldía de Bogotá:
- **`/login` (Acceso y Registro Seguro — Issue `#23` planificada):** Ingreso por documento de identidad (validación lógica 6–10 dígitos, almacenado únicamente como hash `HMAC-SHA256`) + contraseña (`scrypt`) + código institucional opcional por entidad + 3 botones demo de 1 clic para el jurado; cookie `HttpOnly` con acceso por rol real y botón *Cerrar sesión* en el header.
- **`/` (Servidor Público):** Cabina de micro-práctica (3–4 turnos) por voz (`Web Speech API es-CO` anti-eco) o teclado + reporte calibrado.
- **`/entidades` (Líder de Entidad):** Fábrica autónoma de escenarios desde URL oficial (`Firecrawl`, máx. 7.000 chars) o texto de protocolo.
- **`/impacto` (Alcaldía de Bogotá):** Tablero en vivo sin caché (`Semana 4` liviana con 3 sesiones semilla) con banner *Última práctica registrada*.

---

## 2. Stack y Estructura Real del Repo

- **Framework:** Next.js 15 (App Router, `output: 'standalone'`), React 19, TypeScript (`strict: true`).
- **Estilos:** Tailwind CSS v4 (`src/app/globals.css`), iconos `@radix-ui/react-icons`, animación `motion` (Framer Motion), tipografía `Open Sans` (texto y datos) + `Jost` (titulares, geométrica tipo Futura). Primitivos en `src/components/ui/*` y `src/components/motion/*`.
- **Contratos:** Zod en [`src/lib/schemas.ts`](src/lib/schemas.ts).
- **Base de datos:** Instancia compartida **Neon / Supabase** (con Docker PostgreSQL local opcional) usando `pg` en [`src/lib/db.ts`](src/lib/db.ts) con SSL automático para hosts remotos, esquema en [`db/schema.sql`](db/schema.sql) y seed reseteable (`pnpm db:reset`) en [`db/seed.ts`](db/seed.ts).
- **IA (separada por dueño para cero conflictos de merge):**
  - [`src/lib/ai/gemini-client.ts`](src/lib/ai/gemini-client.ts): cliente compartido Google Gemini API (`GEMINI_API_KEY`, `GEMINI_MODEL=gemini-3.5-flash-lite`) con `parseJsonSafe()`, `responseMimeType: "application/json"`, timeout 12s y máximo 1 reintento. *(Propiedad: Juan Manuel `#4`)*
  - [`src/lib/ai/citizen.ts`](src/lib/ai/citizen.ts): ciudadano bogotano simulado. *(Propiedad: Juan Manuel `#5`)*
  - [`src/lib/ai/scenario-gen.ts`](src/lib/ai/scenario-gen.ts): generador de escenarios. *(Propiedad: Juan Manuel `#6`)*
  - [`src/lib/ai/firecrawl.ts`](src/lib/ai/firecrawl.ts): scraper Firecrawl (`onlyMainContent: true`, máx. 7.000 chars, créditos activos). *(Propiedad: Juan Manuel `#6`)*
  - [`src/lib/ai/evaluator.ts`](src/lib/ai/evaluator.ts): evaluador calibrado (4 competencias `0..4` + 2 alertas) y Coach cualitativo. *(Propiedad: Juan Felipe `#9`/`#10`)*

---

## 3. Propiedad Estricta de Archivos y Flujo Git Obligatorio

1. **Nunca edites archivos fuera de tu propiedad** (ver tabla en [`CONTRIBUTING.md`](CONTRIBUTING.md) y [`docs/CONTEXTO-COLABORADORES.md`](docs/CONTEXTO-COLABORADORES.md)). Si necesitas un cambio en `src/lib/schemas.ts`, coordínalo antes.
2. **Prohibido pushear directo a `main`:** Trabaja siempre en una rama `feat/<tu-nombre>-<issue>` desde `main` actualizado.
3. **Antes de abrir PR:** Corre `pnpm typecheck && pnpm lint && pnpm build` (y `pnpm test:smoke` si tocaste `/api/*`).
4. **CI + Revisión:** El workflow [`.github/workflows/ci.yml`](.github/workflows/ci.yml) valida cada PR automáticamente; **Joseph (`@joseph12n`) aprueba y hace merge a `main`**.

---

## 4. Invariantes Técnicas Obligatorias

1. **Ley 1581 de 2012 (Privacy by Design — Separación Auth vs. Analítica):**
   - El documento de identidad entra únicamente por `/api/auth/*`, se valida lógicamente (6–10 dígitos numéricos) y se almacena **solo como hash irreversible `HMAC-SHA256`** (`document_hash` con `AUTH_PEPPER`), junto a la contraseña con `scrypt` (`node:crypto`) y sesión en cookie `HttpOnly` (`AUTH_SECRET`).
   - **Prohibido** guardar documentos en texto plano, correos o teléfonos en PostgreSQL, ni exponerlos en `practice_sessions.server_name`, logs o `/impacto` (`server_name` es únicamente alias visible/demo).
2. **Fórmula única de puntaje:** Siempre usar `scaleRawScore()` de [`src/lib/scoring.ts`](src/lib/scoring.ts):
   `Math.round((1 + (clamped / 4) * 9) * 10) / 10` (`0..4` → `1.0..10.0`), y umbral binario `ALERT_THRESHOLD = 0.6`.
3. **Fail-Soft Parallelism en `/api/evaluate`:** Ejecutar `evaluateWithGemini` y `generateCoachFeedback` en paralelo con `Promise.allSettled`. Si falla el Coach, nunca se pierden los 4 puntajes ni el guardado.
4. **Degradación limpia sin API Key:** Si falta `GEMINI_API_KEY` o `FIRECRAWL_API_KEY` en desarrollo local, los módulos retornan `null` para que los endpoints sigan operando con `src/lib/mocks.ts`.
5. **Lecturas sin caché:** Mantener `export const dynamic = "force-dynamic"` en `GET /api/entities` y `GET /api/dashboard`, y `cache: "no-store"` en fetches del cliente.
6. **Timeouts en Vercel:** Mantener `export const maxDuration = 30` en `POST /api/evaluate` y `POST /api/scenarios/generate`.
7. **Web Speech API Anti-Eco (`es-CO`):** Llamar siempre `window.speechSynthesis.cancel()` al presionar *Hablar*, enviar turno o cambiar de vista; escuchar `onvoiceschanged` para voz en español.

---

## 5. Sistema Visual (Marca Ciudad Bogotá + referencia Invo)

- **Paleta oficial (Manual de Marca, noviembre 2025):** rojo `#E3272A` (hover `#C90B00`) = marca, CTA principal y superficie estructural de las vistas migradas (header y paneles laterales); azul `#225495` (hover `#1A4070`) = interacción, foco, enlaces y series de datos; amarillo `#F9D248` = destaque (botón *Finalizar y Evaluar* listo, micro-hábito, ítem activo de navegación); negro `#000000` = texto principal. Neutros: fondo `#F4F4F4`, superficie `#FFFFFF`, borde `#E4E6EA`, texto secundario `#595A5C`. Semántica `>= 7.5` (`#1F7A4D` / `#E6F4EC`), `5.0–7.4` (`#8A5A00` / `#FDF3D3`), `< 5.0` o alerta `>= 0.6` (`#C90B00` / `#FBE9E9`).
- **Reparto 60‑30‑10:** rojo estructural ≈60 % de la superficie visible (header, paneles laterales y marco de página), neutros ≈30 % (tarjetas, superficies de trabajo y footer) y acentos ≈10 % (azul para interacción/datos; amarillo para ítem activo, micro‑hábito y *Finalizar y Evaluar*). El texto largo siempre sobre superficie neutra; sobre rojo solo texto blanco o negro con contraste AA y nunca párrafos extensos.
- **Forma (referencia Invo):** tarjetas redondeadas con sombra suave. Radios `6px` (controles), `10px`, `14px` (tarjetas), `20px` (paneles grandes) y `full` (pills). Sombras suaves (`shadow-card`, `shadow-raised`, `shadow-pop`); prohibidas las sombras duras o negras y los gradientes neón. Las cards anidadas solo se usan como filas o celdas dentro de una tarjeta (p. ej. tira de KPIs).
- **Tipografía:** `Open Sans` para texto, datos y controles; `Jost` para titulares y cifras destacadas. Cifras siempre con `tabular-nums` y lining; negrita solo para énfasis; mayúsculas únicamente en eyebrows pequeños (guía de Datawrapper).
- **Iconografía:** `@radix-ui/react-icons` (15×15, `currentColor`). Prohibidos los emojis como iconos y mezclar librerías de iconos dentro de una misma vista.
- **Movimiento:** `motion` con `MotionConfig reducedMotion="user"`. Curva firma `cubic-bezier(0.2, 0, 0, 1)`, duraciones 120/240/420 ms, entradas fade + 12–16 px, stagger 40–60 ms con presupuesto `< 500 ms`.
- **Reglas:** controles primarios con área táctil `>= 44px`; foco visible de 2px en azul; cero scroll horizontal de página. Los tokens viven en `src/app/globals.css` y los primitivos en `src/components/ui/*`: no uses hex sueltos en componentes. Referencia completa de pantallas para Figma y frontend en [`docs/PROMPT-FIGMA.md`](docs/PROMPT-FIGMA.md).

---

## 6. Prohibido en las 24 Horas (Scope Lock)

- ❌ OAuth externo, recuperación por correo/SMS ni almacenamiento de documentos en texto plano, correos o teléfonos.
- ❌ Motores de voz en streaming (WebRTC, ElevenLabs, OpenAI Realtime).
- ❌ Segunda base analítica (ClickHouse/MotherDuck) o cambios de ORM (usar `pg` SQL directo).
- ❌ Conversaciones infinitas (máximo 3–4 turnos + *Finalizar y Evaluar*).

---

## 7. Comandos de Verificación

```bash
pnpm typecheck
pnpm lint
pnpm build
pnpm test:smoke
```
