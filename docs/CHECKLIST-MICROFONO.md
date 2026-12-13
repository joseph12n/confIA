# Checklist de la pasada con micrófono — cierre de #13

**Dueño:** Kevin (@KevinSRDev)

**Issue:** #13

**Propósito:** ejecutar en 10–15 minutos la parte de la matriz que no se puede automatizar (voz, anti-eco y práctica completa) y devolver la evidencia para cerrar la issue.

**Entorno:** Chrome de escritorio actualizado, `https://confia-govtech.vercel.app` (HTTPS), micrófono físico, ventana a 1440×900 y zoom 100 %.

---

## 1. Antes de empezar

- [ ] Chrome con permiso de micrófono concedido para el dominio del deploy.
- [ ] Una pestaña con el deploy y sesión demo de **Servidor Público** (botón de 1 clic en `/login`).
- [ ] Volumen del sistema audible (para oír al ciudadano) y sin auriculares con cancelación que oculten el eco.
- [ ] Carpeta `artifacts/qa/` abierta para ir guardando capturas con el nombre indicado.
- [ ] Aviso: evaluar una práctica **escribe una sesión** en la base de la demo. Si se quiere una base limpia, hacer `pnpm db:reset` después.

## 2. Pasos

| ID | Qué hacer | Resultado esperado | Guardar como |
|---|---|---|---|
| V-01 | En `/`, pulsar *Conversar* y dictar «Buenos días, necesito ayuda con mi subsidio de vivienda». | Chrome pide permiso una vez; el texto aparece en el campo y se puede corregir antes de enviar. | `V-01-dictado.png` |
| V-02 | Revisar que el dictado salga en español (no en inglés). | El reconocimiento transcribe en `es-CO`. | `V-02-es-co.txt` (texto dictado) |
| V-03 | Activar la voz del ciudadano y oír el primer turno. | El ciudadano habla en español, con voz `es` (no en inglés). | — |
| V-04 | Con el ciudadano hablando, pulsar *Conversar*. | La locución se corta antes de abrir el micrófono; no se transcribe la voz del ciudadano. | `V-04-anti-eco.mp4` (5 s) |
| V-05 | Escribir un turno y pulsarlo mientras el ciudadano habla. | La locución se corta al enviar (fix del PR #106). | `V-05-envio-corta-tts.mp4` |
| V-06 | Provocar dos respuestas seguidas del ciudadano. | La locución anterior se corta; nunca se solapan. | — |
| V-07 | Con el ciudadano hablando, navegar a `/impacto` y volver. | No queda audio tras el cambio de vista. | `V-07-cambio-vista.txt` |
| V-08 | — | Criterio retirado en #96 (ya no existe el modo conversacional). Se marca `N/A`. | — |
| V-09 | Bloquear el micrófono desde el candado de Chrome y pulsar *Conversar*. | Aviso claro de permiso denegado; el teclado sigue operativo. | `V-09-permiso.png` |
| V-10 | Sin micrófono, completar 3 turnos por teclado. | La práctica se completa y se puede evaluar. | `V-10-teclado.png` |
| B-02 | Mirar *Finalizar y Evaluar* con 1 y con 3 turnos. | Habilitado desde el primer turno; destacado desde el tercero. | `B-02-finalizar.png` |
| B-03 | Pulsar *Finalizar y Evaluar* y leer el reporte. | 4 ejes (Contener, Hacer, Reaccionar, Solucionar), 2 alertas con probabilidad, tabla comparativa y micro-hábito. | `B-03-reporte.png` |
| B-04 | Responder con tono defensivo y sin ruta clara; evaluar. | Ambas alertas se activan (umbral `>= 0.6`) y se ve la probabilidad. | `B-04-alertas.png` |
| B-05 | Cronometrar de primer turno a reporte. | ≤ 3 minutos. | `B-05-tiempos.txt` |
| B-08 | Pulsar *Nueva práctica* al final del reporte. | Vuelve a la cabina con el escenario, sin recargar ni cerrar sesión. | `B-08-nueva-practica.png` |
| B-09 | Con un solo turno del servidor, pulsar *Finalizar y Evaluar*. | Hoy permite evaluar con uno (H-05 sigue vigente): anotarlo, no es un fallo de esta pasada. | `B-09-un-turno.png` |

## 3. Resultados

| Fecha | Ejecutor | V-01 | V-04 | V-05 | V-09 | B-03 | B-04 | B-05 | Observaciones |
|---|---|---|---|---|---|---|---|---|---|
| — | — | — | — | — | — | — | — | — | — |

## 4. Qué devolver

1. Las capturas y videos de la tabla, con el nombre exacto, en `artifacts/qa/`.
2. La fila de resultados completada (PASA / FALLA / N/A por check).
3. Si algo falla: ID, qué se vio, consola de Chrome (F12 → Console) y hora.

Con eso se actualiza `docs/QA-MATRIZ.md` §6, se adjunta la evidencia a la issue #13 y se cierra.
