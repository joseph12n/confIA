# URLs oficiales validadas para `/entidades`

**Dueño:** Kevin (@KevinSRDev)

**Issue:** #12

**Rama:** `feat/kevin-12-firecrawl`

**Fecha de validación:** 2026-12-13

**Alcance:** probar URLs oficiales de entidades de Bogotá contra el pipeline real de Firecrawl de la demo y documentar las mejores para el pitch. No se modifica código ni datos (issue #12).

---

## 1. Método

### 1.1 Qué se probó

Por cada URL candidata:

1. **Estado HTTP real** con `Invoke-WebRequest` (sin seguir redirecciones a ciegas) y URL final.
2. **Extracción con Firecrawl de producción**, llamando `POST /api/scenarios/generate` del deploy `https://confia-govtech.vercel.app` con `sourceType: "url"`. La respuesta trae `sourceMode` (`firecrawl` | `text` | `mock`) y el borrador que Gemini construyó **solo** con el markdown recortado a 7.000 caracteres (`truncateOfficialContent`).
3. **Contenido de la página** con `web_fetch` sobre el HTML servido, para distinguir una página con requisitos reales de una cáscara renderizada por JavaScript.

### 1.2 Credenciales y límites del entorno

- El único rol con permiso de escritura en la demo es `entity_lead` (cuenta demo de Hábitat), y `POST /api/scenarios/generate` solo permite generar para la entidad propia del usuario. Las pruebas se hicieron con esa cuenta para **todas** las URLs.
- Consecuencia: en URLs que no son de Hábitat, el borrador mezcla el contenido de la página con la entidad de la cuenta. Por eso el borrador se usa solo como **señal de que Firecrawl extrajo texto aprovechable**, nunca como contenido publicable.
- No hay `FIRECRAWL_API_KEY` local en este checkout, así que no se inspeccionó el markdown crudo ni el recorte exacto de 7.000 caracteres. Eso queda como verificación pendiente (§5).
- `sourceMode: "firecrawl"` significa "Firecrawl devolvió texto no vacío", **no** "la página es válida": una ruta 404 también produce markdown y un borrador coherente con la página de error (ver caso H-2 en §3).
- Los títulos entre «» son el resultado de **una ejecución** del generador (Gemini no es determinista); sirven para reconocer el tema del borrador, no como cita literal reproducible. Lo que sí es reproducible es `sourceMode` y el contenido de la página.

### 1.3 Reproducir una prueba

```powershell
$base = "https://confia-govtech.vercel.app"
$s = New-Object Microsoft.PowerShell.Commands.WebRequestSession
Invoke-RestMethod "$base/api/auth/demo-login" -Method Post -ContentType "application/json" `
  -Body '{"role":"entity_lead"}' -WebSession $s | Out-Null
$habitat = (Invoke-RestMethod "$base/api/entities").entities |
  Where-Object { $_.slug -eq "secretaria-habitat" }
$body = @{ entityId = $habitat.id; sourceType = "url"; sourceUrl = "<URL a probar>" } | ConvertTo-Json
Invoke-RestMethod "$base/api/scenarios/generate" -Method Post -ContentType "application/json" `
  -Body $body -WebSession $s | ConvertTo-Json -Depth 4
```

---

## 2. URLs recomendadas para la demo

### 2.1 Principal — Hábitat, acompañamiento en servicios públicos

**URL:** `https://habitatbogota.gov.co/transparencia/tramites-y-servicios/acompanamiento-en-servicios-publicos`

| Dato | Resultado |
|---|---|
| HTTP | 200, sin redirecciones |
| Render | Servidor (Drupal): el contenido está en el HTML |
| Firecrawl | `sourceMode: "firecrawl"`, respuesta en unos segundos (el tiempo varía con el arranque en frío del deploy) |
| Borrador observado | «Acompañamiento en PQRS de Servicios Públicos» |
| Lineamientos extraídos | La Secretaría orienta pero **no reemplaza** la respuesta de la ESP; el derecho de PQRS está amparado por la **Ley 142 de 1994**; existe formulario institucional para calificar la atención |
| Tamaño | El cuerpo del trámite ronda los 1.400 caracteres: cabe holgado en el recorte de 7.000 |
| Veredicto | **Recomendada.** Es el mejor caso para el pitch: trámite ciudadano, lineamientos claros y entidad que ya está en el catálogo |

### 2.2 Alterna — Hábitat, Organizaciones Populares de Vivienda

**URL:** `https://habitatbogota.gov.co/transparencia/tramites-y-servicios/organizaciones-populares-vivienda`

| Dato | Resultado |
|---|---|
| HTTP | 200 |
| Render | Servidor |
| Firecrawl | `sourceMode: "firecrawl"`, respuesta en unos segundos |
| Borrador observado | «Trámites para Organizaciones Populares de Vivienda» |
| Lineamientos extraídos | Todos los trámites son **gratuitos y sin intermediarios**; formularios en computador o letra imprenta; solicitudes OPV por la **Ventanilla Única de la Construcción (VUC)** o presencial |
| Tamaño | El contenido del trámite es corto (menos de 2.000 caracteres): cabe holgado en el recorte de 7.000 |
| Veredicto | **Recomendada** como segunda URL de la misma entidad; sirve para mostrar dos trámites distintos del mismo catálogo |

### 2.3 Tercera — Red CADE, SuperCADE Virtual

**URL:** `https://bogota.gov.co/servicios/supercade-virtual` (destino real de `https://supercade.bogota.gov.co/`)

| Dato | Resultado |
|---|---|
| HTTP | 200 tras redirección desde `supercade.bogota.gov.co` |
| Render | Servidor: el HTML servido ya trae el contenido del trámite (unos 5.300 caracteres y 34 menciones de «SuperCADE») |
| Firecrawl | `sourceMode: "firecrawl"`, respuesta en unos segundos |
| Borrador observado | «Uso del SuperCADE Virtual para Peticiones»: canal virtual, agendamiento y radicación de reclamos |
| Tamaño | El contenido del trámite ronda los 5.300 caracteres: cabe en el recorte de 7.000, aunque con poco margen |
| Veredicto | **Recomendada.** Es la URL de Red CADE que mejor se sostiene: página con contenido en el HTML y borrador que reconoce el canal virtual y la radicación de reclamos |

---

## 3. Casos probados y descartados

| ID | URL | HTTP | `sourceMode` | Borrador observado | Veredicto |
|---|---|---|---|---|---|
| H-1 | `https://habitatbogota.gov.co/` (portada) | 200 | firecrawl | «Orientación sobre Subsidios y Trámites de Hábitat» | Aceptable, pero es portada: mucha navegación y poca ruta concreta. Preferir H-3 |
| H-2 | `https://habitatbogota.gov.co/transparencia/tramites-y-servicios/acceso-vivienda/ahorro-para-mi-casa` | **404** | firecrawl | «Encontrando la ruta correcta para vivienda», con un ciudadano que **encuentra un enlace roto** | **Descartada.** Demuestra que una URL 404 pasa el filtro de Firecrawl y contamina el borrador con el texto del error |
| H-3 | `https://habitatbogota.gov.co/transparencia/tramites-y-servicios/acompanamiento-en-servicios-publicos` | 200 | firecrawl | «Acompañamiento en PQRS de Servicios Públicos» | **Recomendada** (§2.1) |
| H-4 | `https://habitatbogota.gov.co/transparencia/tramites-y-servicios/organizaciones-populares-vivienda` | 200 | firecrawl | «Trámites para Organizaciones Populares de Vivienda» | **Recomendada** (§2.2) |
| H-5 | `https://habitatbogota.gov.co/transparencia/tramites-y-servicios/mesa-soluciones` | 200 | firecrawl | «Mesa de Soluciones para Constructores en Bogotá» | Aceptable: contenido sólido, pero el público es constructor, no ciudadanía |
| S-1 | `https://secretariageneral.gov.co/transparencia-y-acceso-la-informacion-publica/tramites-y-servicios` | 200 | firecrawl | «Orientación clara sobre trámites y servicios distritales» | Aceptable como respaldo: listado con trámites, costos y duración; orientación genérica, no un trámite único |
| S-2 | `https://secretariageneral.gov.co/imprenta-distrital` | 200 | firecrawl | «Publicación de actos administrativos en la Imprenta» | Descartada para la demo ciudadana: el contenido apunta a entidades y organismos del Distrito que publican actos administrativos, no a una persona ciudadana |
| R-1 | `https://supercade.bogota.gov.co/` | 301 → `/servicios/supercade-virtual` | firecrawl | «Uso del SuperCADE Virtual para Peticiones» | **Recomendada** (§2.3) |
| A-1 | `https://bogota.gov.co/servicios/alcaldias-locales` | 200 | firecrawl | «Orientación sobre trámites y agendamiento en Bogotá» | **No recomendada:** página renderizada por JavaScript, contenido genérico (agenda, Línea 195, reportar fallas), sin requisitos del trámite |
| B-1 | `https://bogota.gov.co/servicios/guia-de-tramites-y-servicios/certificado-de-residencia` | 200 | firecrawl | «Orientación sobre el Certificado de Residencia en Bogotá» | **No recomendada:** igual que A-1, borrador genérico sin requisitos del certificado |
| B-2 | `https://bogota.gov.co/servicios/guia-de-tramites-y-servicios/otorgamiento-de-la-ayuda-humanitaria-inmediata` | 200 | firecrawl | «Orientación para Ayuda Humanitaria y Canales» | **No recomendada:** mismo patrón de página cliente |
| B-3 | `https://bogota.gov.co/tramites-y-servicios` | **404** | firecrawl | Contenido irrelevante (ya reportado por @joseph12n) | **Descartada:** es una página de error, no un índice; Firecrawl la scrapea igual y el borrador sale con texto ajeno al trámite |
| G-1 | `https://www.gov.co/ficha-tramites-y-servicios/T4287` | 200 | firecrawl | «Resolviendo dudas sobre certificados en Hábitat» | **Descartada:** la ficha es de publicación en el Registro Distrital y el borrador se fue a «certificados»; además la entidad de la ficha no es la del catálogo |

### 3.1 Dominios que no existen o no sirven

| Host | Resultado |
|---|---|
| `supercade.gov.co` / `www.supercade.gov.co` | **No resuelve por DNS** (confirmado con `Resolve-DnsName`) |
| `redcade.gov.co` | **No resuelve por DNS** |
| `alcaldiaslocales.gov.co` | **No resuelve por DNS** |
| `supercade.bogota.gov.co` | Resuelve y redirige a `https://bogota.gov.co/servicios/supercade-virtual` |

Rutas de Hábitat que devolvieron 404 y que conviene no usar: `/transparencia/tramites-y-servicios` (el índice real vive en `/transparencia/tramites-servicios`), y toda la rama `/transparencia/tramites-y-servicios/acceso-vivienda/*` probada (ahorro, oferta preferente, reduce tu cuota, arriendo temporal).

---

## 4. Lectura para el producto

1. **La página importa más que el dominio.** El mismo dominio de Hábitat entrega un borrador útil en una página de trámite con contenido servidor y uno contaminado en una ruta 404. La URL de detalle es la que decide.
2. **Las páginas de la guía de trámites de `bogota.gov.co` son cáscaras cliente.** Rutas como `/servicios/guia-de-tramites-y-servicios/*` y `/servicios/alcaldias-locales` no exponen los requisitos en el HTML; Firecrawl devuelve una señal genérica de canales y turnos. No todas las rutas del portal son así (SuperCADE Virtual sí trae contenido), así que la regla es revisar la página concreta, no el dominio.
3. **El tercer actor del catálogo (Alcaldías Locales) no tiene una URL de trámite servidor que funcione hoy.** Opciones: usar el modo texto en `/entidades` para esa entidad, o publicar un escenario semilla ya redactado.
4. **Coincide con la decisión de producto que dejó abierta @joseph12n:** conviene pedir una URL de detalle (no de índice) y, si se quiere blindar la demo, validar que el markdown hable de un trámite antes de generar. Este documento no implementa esa heurística: la issue #12 solo pedía validar y documentar.

---

## 5. Verificación pendiente (no bloquea la demo)

- Confirmar con `FIRECRAWL_API_KEY` local el markdown crudo de las tres URLs recomendadas y que el recorte a 7.000 caracteres no corte los lineamientos (con el HTML actual, el cuerpo de Hábitat ronda los 1.400 caracteres, el de SuperCADE Virtual unos 5.300 y el de Secretaría General es un listado corto).
- Revisar la §2.3 (SuperCADE Virtual) en Chrome antes del pitch: el HTML trae el contenido, pero conviene confirmar que el borrador se mantiene en tema con el texto completo de la página.
- Si el deploy cambia de base de datos o de contenido, repetir las pruebas: las fechas de validación están en el encabezado.

---

## 6. Registro

| Fecha | Entorno | Ejecutor | URLs probadas | Resultado |
|---|---|---|---|---|
| 2026-12-13 | Producción `https://confia-govtech.vercel.app`, `entity_lead` demo | Kevin (@KevinSRDev) | 13 candidatas | 3 recomendadas, 3 aceptables, 7 descartadas |
