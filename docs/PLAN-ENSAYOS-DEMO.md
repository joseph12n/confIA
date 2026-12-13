# Plan de ensayos y video pitch — ConfIA

**Dueño:** Kevin (@KevinSRDev)

**Issue:** #14

**Rama:** `feat/kevin-14-ensayos`

**Base:** [`docs/plan-maestro.md`](plan-maestro.md) §8 (cronograma) y §9 (guion del video)

---

## 1. Objetivo

Llegar al cierre con tres cosas verificadas, no con una promesa:

1. La base de la demo limpia y con datos semilla (Semana 4 liviana).
2. Dos ensayos cronometrados de los tres actos, con tiempos anotados.
3. Video pitch grabado, subido a YouTube y formulario oficial enviado con al menos 40 minutos de margen.

---

## 2. Precondiciones

| # | Requisito | Cómo se verifica |
|---|---|---|
| 1 | Deploy HTTPS vivo (#83) | `curl -s -o NUL -w "%{http_code}" <URL>/api/entities` → 200 |
| 2 | `DATABASE_URL` de la demo con acceso desde la máquina que hará `db:reset` | `pnpm db:reset` termina con «Seed de ConfIA completado con éxito» |
| 3 | `GEMINI_API_KEY` y `FIRECRAWL_API_KEY` activas en el deploy | `POST /api/scenarios/generate` con una URL devuelve `sourceMode: "firecrawl"` |
| 4 | Cuentas demo sembradas | `pnpm db:demo-users` imprime los 3 roles |
| 5 | Chrome actualizado y micrófono probado | Dictado `es-CO` en `/` (V-01 de la matriz) |
| 6 | Tope oficial del video confirmado | 2 o 3 minutos; el guion se elige en §5 |

### 2.1 Reset antes de grabar

```bash
# Contra la base de la demo (hosteada) o contra la local, según el entorno
pnpm db:reset        # esquema + 3 entidades + 7 escenarios + 29 sesiones seed (Semana 4 liviana)
pnpm db:demo-users   # las cuentas demo sobreviven al reset, pero se re-siembran por seguridad
```

Comprobaciones después del reset:

```sql
SELECT count(*) FROM practice_sessions;   -- 29 sesiones semilla
SELECT count(*) FROM scenarios;           -- 7 escenarios
SELECT count(*) FROM entities;            -- 3 entidades
SELECT count(*) FROM users;               -- 3 cuentas demo
```

`db:reset` **no** borra `users` (solo trunca `practice_sessions` y `scenarios`), pero si se recreó el clúster hay que repetir `pnpm db:demo-users`.

---

## 3. Los tres actos

| Acto | Vista | Qué se muestra | Tiempo objetivo |
|---|---|---|---|
| 1 | `/entidades` | Un líder de entidad pega una URL oficial y genera un escenario con `Origen: firecrawl`; se ve el borrador con 3 puntos y se publica. | 35–45 s |
| 2 | `/` | Cabina: el ciudadano habla, el servidor responde por voz (o teclado si falla el micrófono), se completa la práctica y se pulsa *Finalizar y Evaluar*. Reporte con 4 ejes, 2 alertas y micro-hábito. | 50–60 s |
| 3 | `/impacto` | El tablero sube en vivo: banner *Última práctica registrada* con la sesión recién evaluada; se pulsa el botón de actualización y se ve que no hay caché. | 30–40 s |

**Cierre:** una frase de valor (hábito diario medible por entidad, sin PII) y el nombre del producto.

---

## 4. Guion de 2:45 (si el tope es 3 minutos)

| t | Plano | Acción | Locución (idea) |
|---|---|---|---|
| 0:00 | Portada + header | Logo, tagline | «Cada día, 3 minutos para recuperar la confianza de la ciudadanía.» |
| 0:10 | `/entidades` | Login `entity_lead`, pegar URL de Hábitat, generar | «Cada entidad fabrica sus propios escenarios desde su protocolo oficial.» |
| 0:40 | `/` | Entrar como `server`, primer turno por voz | «El servidor practica con un ciudadano simulado, por voz o teclado.» |
| 1:05 | `/` | Turno 2, pausa emocional, turno 3 | «La cabina mide también el lenguaje no verbal y la pausa.» |
| 1:30 | `/` | *Finalizar y Evaluar* | «El evaluador calibrado puntúa 4 competencias, sin reemplazar la certificación.» |
| 1:50 | Reporte | 4 ejes, alertas, micro-hábito | «No es una nota: es un micro-hábito para la próxima atención.» |
| 2:10 | `/impacto` | Banner de última práctica, actualizar | «La Alcaldía ve el impacto por entidad, en vivo, sin PII.» |
| 2:30 | Cierre | Logo | «ConfIA: el gimnasio diario de los cuidadores de la confianza.» |

## 5. Guion de 1:50 (si el tope es 2 minutos)

| t | Acción |
|---|---|
| 0:00 | Portada + una frase de problema (57 % de los servidores va una sola vez al curso). |
| 0:12 | `/entidades`: URL → borrador (`Origen: firecrawl`). |
| 0:35 | `/`: un turno por voz + *Finalizar y Evaluar*. |
| 0:55 | Reporte: 4 ejes + alerta + micro-hábito. |
| 1:20 | `/impacto`: banner y actualización. |
| 1:40 | Cierre con el nombre y la promesa. |

---

## 6. Checklist de grabación

Antes de grabar:

- [ ] `pnpm db:reset` y `pnpm db:demo-users` ejecutados y comprobados (§2.1).
- [ ] Deploy en `NEXT_PUBLIC_APP_ENV=demo` y `DEMO_ACCOUNTS=1` (los 3 botones de 1 clic visibles).
- [ ] Una práctica de prueba **no** deja basura: si se hace, volver a resetear antes de la toma buena.
- [ ] Micrófono probado y permiso concedido en el perfil de Chrome que se va a usar.
- [ ] Ventana a 1440×900, zoom 100 %, sin notificaciones ni pestañas visibles.
- [ ] OBS/QuickTime configurado a 1080p, audio del sistema + voz.
- [ ] Guion impreso o en segunda pantalla y cronómetro visible (no en la grabación).

Después de grabar:

- [ ] Dos tomas como mínimo; se elige la mejor (no se edita el flujo, solo cortes).
- [ ] Subir a YouTube (público o no listado según reglas del evento).
- [ ] Probar el enlace en una ventana de incógnito.
- [ ] Enviar el formulario oficial con URL de Vercel, repo y video, **mínimo 40 min antes** del cierre.

---

## 7. Registro de ensayos

| # | Fecha | Entorno | Acto 1 | Acto 2 | Acto 3 | Total | Resultado | Notas |
|---|---|---|---|---|---|---|---|---|
| 1 | — | Local / Vercel | — | — | — | — | — | — |
| 2 | — | Vercel HTTPS | — | — | — | — | — | — |

Regla: si un ensayo pasa de 3:00 (o de 2:00 si el tope es 2 min), se recorta locución, no flujo.

---

## 8. Plan B (si algo falla en vivo)

| Fallo | Plan B |
|---|---|
| Micrófono o permiso | Responder por teclado; el guion no cambia de actos. |
| Gemini/Firecrawl caídos | El borrador sale como *Origen: mock* y el reporte con motor simulado; se declara en la locución («modo degradado») en vez de ocultarlo. |
| Base de datos vacía o sin datos | `pnpm db:reset` + `db:demo-users`; si no hay acceso, usar la instancia local con Docker/embedded y grabarlo como demo. |
| `/impacto` sin sesiones | Evaluar una práctica antes de grabar el acto 3 (y luego resetear si se quiere una toma limpia). |
