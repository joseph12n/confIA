# Auditoría de implementación — N1–N13

**Fecha:** 12 de diciembre de 2026.
**Alcance:** repo `confIA` en `main` (commit `603fd7f`) y PR abierto **#16** (`feat/juanfelipe-bd-evaluacion`).
**Método:** lectura de código, contratos, datos semilla, APIs, vistas y tests; verificación local de `pnpm typecheck`, `pnpm lint` y `pnpm build`.
**Fuente de necesidades:** [`docs/CONTEXTO-MAESTRO.md`](CONTEXTO-MAESTRO.md).

> **Línea base:** typecheck, lint y build pasan en `main`. Los smoke tests requieren servidor levantado y, para el camino PostgreSQL, `DATABASE_URL`; no se ejecutaron en esta auditoría.

---

## 1. Resumen ejecutivo

La **capa de producto y UI está bien encaminada**: las 3 vistas existen, los contratos Zod son la fuente única, el scoring es único, el evaluador Gemini y el Coach están separados del chat, y hay mocks para arrancar sin API keys. El **gap principal está en la capa de datos**: `src/lib/db.ts` existe pero **ninguna ruta lo importa**; `/api/entities`, `/api/scenarios`, `/api/evaluate` y `/api/dashboard` responden desde el store en memoria. El PR **#16** ya conecta `/api/evaluate` y `/api/dashboard` a PostgreSQL; falta el catálogo (entidades/escenarios), que es el **split-brain** que el propio PR #16 documenta.

**Prioridad:** cerrar el catálogo persistente (N4/N6) y el guard de PII en `serverName` (N7), sumar el 7.º escenario (N5) y las mejoras de accesibilidad/límite de turnos (N9). N12/N13 quedan como piloto.

## 2. Estado por necesidad

| Necesidad | Estado | Evidencia actual | Gap principal |
|---|---|---|---|
| **N1 Hábito diario** | Parcial | Cabina de 2 min, 3–4 turnos, voz + teclado (`InterviewBooth.tsx`). | No se bloquea al llegar a 4 turnos; no hay métrica de recurrencia (MVP por entidad). |
| **N2 Retención activa** | Implementado | Simulación con ciudadano dinámico y feedback por sesión (`/api/chat`, `/api/evaluate`). | Verificar con Gemini real y API key. |
| **N3 Medición real** | Parcial | 4 competencias + 2 alertas + Coach separado (`evaluator.ts`, `scoring.ts`). | La persistencia real llega con PR #16; en `main` devuelve `persistedIn: "mock"`. |
| **N4 Autonomía por entidad** | Crítico | `/entidades` + Firecrawl + generador (`/api/scenarios/generate`). | `/api/entities` y `/api/scenarios` son **solo mock**; lo publicado no llega a PostgreSQL. |
| **N5 Brechas de atención** | Parcial | 6 escenarios semilla alineados a P2.9, lenguaje claro y enfoque diferencial (`seed-data.ts`). | Falta el 7.º escenario campesino/étnico definido en el contexto. |
| **N6 Impacto medible** | Parcial | `/impacto` + builder de tablero; PR #16 lo conecta a PostgreSQL. | Depende del merge de #16 y del catálogo persistente para ver escenarios nuevos. |
| **N7 Privacidad** | Parcial | Esquema sin cédula/correo/teléfono; alias demo. | `serverName` acepta cualquier texto (2–80 chars): permite PII real. |
| **N8 Stack Alcaldía** | Implementado | Next.js 15, PostgreSQL, Dockerfile, compose, Azure/AKS documentado; build verde. | — |
| **N9 Accesibilidad** | Parcial | Flujo por teclado completo, contraste, `prefers-reduced-motion`. | Faltan `aria-live` en transcripción, label del input, `aria-pressed` en micrófono/TTS, `role="alert"` en errores; no hay tope de 4 turnos. |
| **N10 Resiliencia** | Implementado | Mocks con Zod, `Promise.allSettled`, `maxDuration = 30`, sin caché. | El camino DB del catálogo no existe todavía (N4). |
| **N11 No certificar** | Implementado | El copy habla de práctica y evaluación, no de certificación oficial. | — |
| **N12 Multicanal** | Piloto | No implementado. | Requiere `channel` en `scenarios` y encuadre del simulador. |
| **N13 Convocatoria** | Piloto | No implementado. | Enlace compartible por entidad/escenario. |

## 3. Hallazgos detallados

### H1. Las rutas de catálogo no usan PostgreSQL (bloqueante para N4/N6)

- `src/app/api/entities/route.ts:8` devuelve `getMockEntitiesResponse()` siempre.
- `src/app/api/scenarios/route.ts:23` crea el escenario con `createMockScenario()` siempre.
- `src/lib/db.ts` no tiene importadores en `src/` (`grep -rn "lib/db" src` → sin resultados).
- Consecuencia: un escenario creado en `/entidades` no existe en PostgreSQL, por lo que la sesión evaluada cae a `persistedIn: "mock"` y **nunca aparece en `/impacto`**. Es el split-brain que el PR #16 describe en su revisión.

### H2. PR #16 ya cubre evaluación y dashboard (no duplicar)

- Añade `src/lib/repository.ts` con `findPracticeContextInDatabase`, `insertPracticeSession` y `loadDashboardInputFromDatabase`.
- `/api/evaluate` y `/api/dashboard` leen/escriben PostgreSQL con fallback.
- Estado: aprobado por revisión humana y CI/Sonar en verde; **pendiente de merge**.
- Implicación: el PR de catálogo debe **stackearse sobre #16** o esperar su merge para reutilizar `repository.ts`.

### H3. `serverName` permite PII (bloqueante para N7)

- `src/lib/schemas.ts:106`: `serverName: z.string().trim().min(2).max(80)`.
- Se persiste y se muestra sin filtro. Nada impide un nombre real, un correo o una cédula.
- Mitigación propuesta: rechazar emails y secuencias de 6+ dígitos; mantener el alias demo en UI y copy.

### H4. Falta el 7.º escenario (N5)

- `src/lib/seed-data.ts` contiene 6 escenarios; el contexto exige uno campesino/étnico.
- `tests/smoke-api.mjs:41` exige `>= 6`; agregar uno no rompe el test.

### H5. Accesibilidad y límite de turnos (N9/N1)

- `InterviewBooth.tsx:536` no tiene `aria-live` en la transcripción: el ciudadano simulado no se anuncia a lectores de pantalla.
- `InterviewBooth.tsx:611` input sin `<label>` ni `aria-label`.
- `InterviewBooth.tsx:582` botón de micrófono sin `aria-pressed`; `InterviewBooth.tsx:500` TTS sin `aria-pressed`.
- `InterviewBooth.tsx:571` error sin `role="alert"`.
- `InterviewBooth.tsx:365` resalta “Finalizar” tras 3 turnos, pero **no impide** seguir enviando turnos; no se cumple el tope de 4.

### H6. Tests

- `tests/smoke-api.mjs` cubre el camino mock, no el camino PostgreSQL.
- `buildDashboardResponse` y `relativeWeekLabel` (PR #16) son puros y no tienen pruebas; `relativeWeekLabel` con fecha inválida puede devolver `WEEK_LABELS[NaN]`.
- No hay test del guard de PII ni del tope de turnos.

## 4. Plan de PRs

| PR | Cambio | Necesidad | Dependencia | Criterio de aceptación |
|---|---|---|---|---|
| **#17 (este)** | Contexto maestro + evidencia + enlaces | Transversal | — | Documentos enlazados; agentes leen N1–N13 antes de codificar |
| **B** | 7.º escenario campesino/étnico en seed | N5 | — | `SEED_SCENARIOS.length === 7`; smoke sigue verde |
| **C** | Accesibilidad (aria-live, labels, pressed, alert) + tope de 4 turnos | N9/N1 | — | Flujo completo por teclado; 4.º turno bloquea envío; sin regresiones |
| **D** | Guard de PII en `serverName` | N7 | — | Rechaza email y 6+ dígitos; alias demo sigue funcionando |
| **E** | Catálogo persistente (`/api/entities`, `/api/scenarios`, lookups de chat/generate) | N4/N6 | **#16 mergeado** (o stacked) | Escenario publicado aparece en `/` y en `/impacto`; `source: "database"` |
| **F** (futuro) | Multicanal y enlace compartible | N12/N13 | Post-MVP | 1 escenario por canal; enlace por entidad sin login |

## 5. Verificación

```bash
pnpm typecheck
pnpm lint
pnpm build
# Con servidor:
pnpm test:smoke
```

**Regla:** ningún PR de este plan toca PII ni credenciales; todos mantienen el scoring único y el fallback mock.
