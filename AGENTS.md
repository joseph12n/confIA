# AGENTS.md — Contexto Canónico para Agentes de IA en ConfIA

Este archivo define las reglas arquitectónicas, visuales y operativas de **ConfIA** para cualquier asistente o agente de codificación que trabaje en este repositorio durante la **GovTech Hackathon 2026**.

---

## 1. Propósito del Producto (Solo MVP de 24h)

**ConfIA** es el *Gimnasio Diario de Cuidadores de la Confianza* para la Secretaría General de la Alcaldía de Bogotá:
- **`/` (Servidor Público):** Cabina de micro-práctica (3–4 turnos) por voz (`Web Speech API es-CO` anti-eco) o teclado + reporte calibrado.
- **`/entidades` (Líder de Entidad):** Fábrica autónoma de escenarios desde URL oficial (`Firecrawl`, máx. 7.000 chars) o texto de protocolo.
- **`/impacto` (Alcaldía de Bogotá):** Tablero en vivo sin caché (`Semana 4` liviana con 3 sesiones semilla) con banner *Última práctica registrada*.

---

## 2. Stack y Estructura Real del Repo

- **Framework:** Next.js 15 (App Router, `output: 'standalone'`), React 19, TypeScript (`strict: true`).
- **Estilos:** Tailwind CSS v4 (`src/app/globals.css`), `lucide-react`, fuente `Plus Jakarta Sans`.
- **Contratos:** Zod en [`src/lib/schemas.ts`](src/lib/schemas.ts).
- **Base de datos:** PostgreSQL con `pg` (`node-postgres`) en [`src/lib/db.ts`](src/lib/db.ts), esquema en [`db/schema.sql`](db/schema.sql) y seed reseteable (`pnpm db:reset`) en [`db/seed.ts`](db/seed.ts).
- **IA:** Stubs listos para conectar en [`src/lib/ai/claude.ts`](src/lib/ai/claude.ts) y [`src/lib/ai/firecrawl.ts`](src/lib/ai/firecrawl.ts). (Evaluador cuantitativo consolidado en **Claude Haiku** calibrado por falta de créditos en TypeSafe AI).

---

## 3. Invariantes Técnicas Obligatorias

1. **Ley 1581 de 2012 (Cero PII):** Nunca agregar columnas o inputs de cédula, correo, teléfono ni datos personales reales. `server_name` es únicamente un alias demo editable.
2. **Fórmula única de puntaje:** Siempre usar `scaleRawScore()` de [`src/lib/scoring.ts`](src/lib/scoring.ts):
   `Math.round((1 + (clamped / 4) * 9) * 10) / 10` (`0..4` → `1.0..10.0`), y umbral binario `ALERT_THRESHOLD = 0.6`.
3. **Fail-Soft Parallelism en `/api/evaluate`:** Ejecutar evaluador cuantitativo calibrado (**Claude Haiku**, 4 competencias + 2 alertas) y Coach cualitativo con `Promise.allSettled`. Si falla el Coach, nunca se pierden los 4 puntajes ni el guardado.
4. **Structured Output Hardening:** Validar toda salida de LLM con `parseJsonSafe()` + Zod (o Tool Use forzado) con máximo 1 reintento.
5. **Lecturas sin caché:** Mantener `export const dynamic = "force-dynamic"` en `GET /api/entities` y `GET /api/dashboard`, y `cache: "no-store"` en fetches del cliente.
6. **Timeouts en Vercel:** Mantener `export const maxDuration = 30` en `POST /api/evaluate` y `POST /api/scenarios/generate`.
7. **Web Speech API Anti-Eco (`es-CO`):** Llamar siempre `window.speechSynthesis.cancel()` al presionar *Hablar*, enviar turno o cambiar de vista; escuchar `onvoiceschanged` para voz en español.

---

## 4. Sistema Visual (Estética Cívica GOV.UK + Linear)

- **Tokens:** Fondo `#F8FAFC` · Superficies `#FFFFFF` con borde `1px solid #E2E8F0` · Texto `#0F172A` / `#475569` · Acento `#1E3A8A` (`#1E40AF` hover) · Detalle `#D97706` · Semántica `>= 7.5` (`#059669` / `#ECFDF5`), `5.0–7.4` (`#D97706` / `#FFFBEB`), `< 5.0` o alerta `>= 0.6` (`#DC2626` / `#FEF2F2`).
- **Reglas:** `tabular-nums` obligatorio en todo puntaje, KPI y contador. Cero gradientes neón, cero cards anidadas dentro de cards.

---

## 5. Prohibido en las 24 Horas (Scope Lock)

- ❌ Login real, registro de usuarios, JWT o OAuth.
- ❌ Motores de voz en streaming (WebRTC, ElevenLabs, OpenAI Realtime).
- ❌ Segunda base analítica (ClickHouse/MotherDuck) o cambios de ORM (usar `pg` SQL directo).
- ❌ Conversaciones infinitas (máximo 3–4 turnos + *Finalizar y Evaluar*).

---

## 6. Comandos de Verificación

```bash
pnpm typecheck
pnpm lint
pnpm build
pnpm test:smoke
```
