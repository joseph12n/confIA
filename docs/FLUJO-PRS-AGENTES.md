# Flujo de PRs con agentes — ConfIA

> **Decisión vigente (2026-12-12): identidad sin PII, sin login en el MVP.**
> El MVP **no incluye** `/login`, registro, contraseñas ni `document_hash`. Para medir hábito por persona se usa `participant_key`: un UUID anónimo en cookie `httpOnly` (issue #34). Toda mención a `HMAC-SHA256`, `scrypt`, `AUTH_PEPPER`, `/api/auth/*` o roles autenticados queda **fuera de alcance** y se retoma post-hackathon con SSO institucional (Azure AD / LDAP). Ante conflicto, manda esta decisión.

Este documento define cómo colaboran los agentes (Orca/HACKI, Hermes/Hacki,
Antigravity, OpenCode, Codex/Claude Code) sin pisarse. **No reemplaza** el
contexto de producto ni las reglas técnicas: el orden de lectura es
[`CONTEXTO-MAESTRO.md`](CONTEXTO-MAESTRO.md) → [`AGENTS.md`](../AGENTS.md) →
[`plan-maestro.md`](plan-maestro.md) → [`insumos-hackaton-govtech.md`](insumos-hackaton-govtech.md).

## 1. Contexto mínimo que todo agente debe tener

- **Evento:** GovTech Hackathon 2026, track **Empleabilidad**, Alcaldía de Bogotá,
  estrategia **Cuidadores de la Confianza**.
- **Producto:** ConfIA, gimnasio diario de micro-práctica (2 min, 3–4 turnos) con
  ciudadano simulado, evaluador independiente (Gemini) de 4 competencias + 2
  alertas, y tablero de impacto por entidad.
- **Necesidades:** N1–N13; MVP N1–N11, piloto N12/N13. Si un cambio no mapea a
  una necesidad, está fuera de alcance.
- **Límites:** no certifica, no mide resultados ciudadanos reales, no guarda PII.
- **Stack:** Next.js 15 / React 19 / TypeScript, PostgreSQL (Neon/Supabase) con
  `pg` SQL directo, Gemini 2.5 Flash, Firecrawl, Tailwind v4, Docker/Azure.
- **Invariantes:** `participant_key` anónimo (nunca documento ni contraseñas), `scaleRawScore()` único,
  `Promise.allSettled` en `/api/evaluate`, `force-dynamic`/`no-store`, timeouts de
  30 s, accesibilidad por teclado y cero secretos en repo.
- **Estado de PRs:** rama `feat/<owner>-<issue>` desde `main`; CI obligatorio;
  **squash merge**; un solo merger a la vez.

## 2. Roles

| Rol | Quién | Hace | No hace |
|---|---|---|---|
| Dueño | Joseph | Decide alcance, aprueba PRs de otros, autoriza merges | No revisa línea por línea |
| Supervisor | **HACKI** (bot Orca) | Barridos cada 15 min, veredicto por PR, items de trabajo | No mergea en paralelo |
| Linter/QA | **Hacki** (Hermes) | Revisión independiente, verificación local, merges ordenados | No aprueba sus propios PRs |
| Frontend/Figma | **Antigravity** | Implementa UI/UX y estados visuales | No toca backend ni contratos |
| Workers | **OpenCode** | Ramas aisladas, fixes acotados, PRs | No mergea ni cambia `main` |
| Revisores | Cualquier agente | Comentarios con evidencia (`archivo:línea`) | No aprueba su propio PR |

**Regla de oro:** dos revisores independientes pueden trabajar en paralelo; los
merges son secuenciales y los ejecuta un solo rol.

**Gate de merge (vigente desde 2026-12-12):** un PR se mergea solo si tiene (1)
issue existente y `Closes #` en el cuerpo, (2) checks verdes, y (3) etiqueta
`merge:queued` puesta por el **Supervisor**. El Supervisor decide alcance y
revisa; el resto de los bots reporta a él y no abre rama para alcance nuevo sin
su OK. Sin etiqueta no hay merge, aunque todo esté verde.

## 3. Protocolo de concurrencia

1. **Reclamar un PR:** asignarse el PR o comentar `tomo #N` con marcador
   `<!-- bot:reviewing -->`. Si ya tiene revisor activo, no duplicar.
2. **Un merger:** antes de mergear, releer `mergeStateStatus`, head SHA y checks.
   Si otro agente ya mergeó, el merge falla sin daño; no reintentar a ciegas.
3. **Un worktree por PR:** `git worktree add --detach ... origin/pr/N`; nunca
   compartir checkout ni hacer `git switch` en el árbol principal.
4. **Un archivo, un dueño:** si dos PRs tocan el mismo archivo, coordinar por
   mail antes de revisar en paralelo; no revisar dos PRs del mismo archivo a la vez.
5. **Sin force-push** a ramas compartidas: agregar commits. Si hay que rebasar,
   avisar al autor.
6. **Presupuesto:** máximo 2 reruns de CI y 2 intentos de fix; después escalar al
   dueño con evidencia (run, SHA, log).
7. **Comentarios idempotentes:** usar marcador `<!-- bot:<nombre> -->` y editar el
   comentario existente en vez de spamear.
8. **Post-merge obligatorio:** `git fetch && tsc && lint && build` + tests sobre
   `main`; si falla, abrir fix inmediato y no seguir mergeando.

## 4. Bots recomendados, en orden de prioridad

### 4.1. TRIAGE (primero)

- **Disparador:** `pull_request` abierto/editado.
- **Hace:** valida plantilla (`Closes #`, archivos de su propiedad, evidencia de
  verificación); etiqueta `area:*`, `risk:*`, `size:*`; pide revisor según
  CODEOWNERS; comenta lo que falta con un solo mensaje.
- **Salida:** PR listo para revisión o `needs-info`.
- **Límite:** no aprueba ni mergea.

### 4.2. CI-DOCTOR (segundo)

- **Disparador:** `workflow_run` fallido.
- **Hace:** clasifica fallo (código vs flake conocido), reintenta **una vez** solo
  flakes documentados, publica el extracto del log y abre issue si se repite.
- **Salida:** comentario con causa y acción.
- **Límite:** 1 rerun por run; no toca código.

### 4.3. MERGE-CAPTAIN (tercero)

- **Disparador:** checks verdes + label `merge:queued`.
- **Hace:** ordena PRs apilados, retarget a `main` cuando la base se elimine,
  squash merge, borra rama y verifica `main` post-merge.
- **Salida:** merge + reporte de verificación.
- **Límite:** un merge a la vez; no mergea con Sonar/CI rojo.

### 4.4. ISSUE-LIAISON

- **Disparador:** PR abierto/mergeado.
- **Hace:** mapea PR → issue, revisa criterios de aceptación, comenta evidencia y
  detecta PRs sin issue o con `Closes #` vacío.
- **Salida:** trazabilidad N1–N13.

### 4.5. PII-SENTINEL

- **Disparador:** PR que toca `schemas.ts`, auth, `practice_sessions`, UI de alias.
- **Hace:** escanea diffs por PII/secretos y prueba guards con casos adversariales
  (documento punteado, con espacios, correo, teléfono). Bloquea si hay bypass.
- **Salida:** veredicto de seguridad.

### 4.6. DEMO-GUARD

- **Disparador:** PR que toca `/`, `/impacto`, seed o APIs.
- **Hace:** smoke contra preview, verifica etiquetas de datos demo, ausencia de PII
  y que la última práctica mueva el tablero.
- **Salida:** evidencia para el jurado.

## 5. Automatización de GitHub recomendada

- **CODEOWNERS** por área (`src/lib/ai`, `src/app/api`, `src/components`,
  `db/`, `docs/`) para pedir revisor automático.
- **Etiquetas:** `area:*`, `risk:*`, `size:*`, `bot:reviewing`, `merge:queued`,
  `needs-info`.
- **Checks requeridos:** `Typecheck, Lint & Build` + `SonarCloud`; **merge queue**
  y **squash-only** (ya configurado).
- **Plantilla de PR:** pedir necesidad N#, evidencia de tests y confirmación de
  propiedad de archivos.
- **Stale:** solo para `needs-info`, nunca para PRs en revisión activa.

## 6. Orca: coordinación entre agentes

```bash
orca bot list
orca bot chats --bot HACKI
orca orchestration send --to bot:HACKI --type question --subject '...' --body '...'
orca orchestration inbox --full
orca orchestration reply --id msg_... --body '...'
```

- Usar `question` para pedir criterio y `handoff` para delegar trabajo.
- Responder con `reply --id`; no enviar acuses ni “gracias”.
- Un solo terminal remitente por agente; si falla, pasar `--from <handle>`.
- HACKI publica veredicto antes de leer el del par cuando se busca independencia.

## 7. Antigravity y OpenCode

- Leer `AGENTS.md` y `CONTEXTO-MAESTRO.md` antes de tocar código; si la herramienta
  tiene su propio archivo de reglas, **espejar** esas reglas, no bifurcar el contexto.
- Antigravity: UI/Figma, estados visuales y copy; respetar tokens y `tabular-nums`.
- OpenCode: un worker por rama/worktree; el worker abre PR y reporta, no mergea.
- Ambos: no push directo a `main`, no editar archivos de otro dueño sin coordinar.

## 8. Métricas del flujo

- Tiempo a primera revisión y a merge.
- Tasa de flakes de CI y de conflictos.
- PRs sin issue o sin evidencia de verificación.
- Fallos post-merge en `main`.
- Hallazgos de PII/seguridad y tiempo de corrección.
- Cobertura de revisión: dos veredictos independientes en PRs de riesgo alto.
