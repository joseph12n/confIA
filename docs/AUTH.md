# Autenticación y sesión (issue #52)

Login por documento con JWT para seccionar usuarios en la demo, **aditivo** sobre el identificador anónimo de la issue #34: sin sesión, la aplicación funciona igual que antes con `participant_key`.

## Variables de entorno

| Variable | Obligatoria | Mínimo | Para qué |
|---|---|---|---|
| `JWT_SECRET` | Sí | 32 caracteres | Firma la cookie de sesión (`HS256`). |
| `AUTH_PEPPER` | Sí | 32 caracteres | Secreto del `HMAC-SHA256` con el que se guarda el documento. |
| `DATABASE_URL` | Sí | — | Las rutas de auth y de progreso requieren PostgreSQL. |

**Fallo cerrado, también en desarrollo.** Si falta cualquiera de las dos, o mide menos de 32 caracteres, `POST /api/auth/login` responde **503** («La autenticación no está configurada en este entorno») y `me` / `progress` niegan el acceso. No hay secreto por defecto ni secreto efímero: la aplicación arranca, pero el login queda apagado.

### Dónde va cada cosa

| Archivo | Contenido | ¿Se commitea? |
|---|---|---|
| `.env.example` | plantilla con las claves **vacías** (`JWT_SECRET=`) | **Sí** |
| `.env.local` | los valores **reales** | **No**, está en `.gitignore` |

Nunca escribas un valor real en `.env.example`: ese archivo es público y va al historial de git. Un secreto commiteado no se arregla con otro commit —queda en los objetos del repositorio— y obliga a rotar `JWT_SECRET` y `AUTH_PEPPER` y a invalidar todas las sesiones emitidas.

Generar valores de desarrollo y guardarlos **en `.env.local`**:

```bash
openssl rand -hex 32   # 64 caracteres: uno para JWT_SECRET y otro para AUTH_PEPPER
```

## PostgreSQL local sin Docker

Para probar el login de punta a punta sin instalar nada en el sistema:

```bash
pnpm db:dev          # clúster embebido en .dev-db/ (persistente) en localhost:5432
pnpm db:schema       # en otra terminal
pnpm db:seed
pnpm db:demo-users   # 3 cuentas, una por rol (contraseña en DEMO_USER_PASSWORD)
pnpm dev
```

`pnpm db:dev` usa `embedded-postgres` (dependencia de desarrollo) y crea la base
`confia`. Los datos viven en `.dev-db/`, que está ignorado por git. En CI y en
entornos hosteados se sigue usando `DATABASE_URL`.

## Matriz de acceso por rol

Cada rol ve **solo su vista**: el control vive en `src/middleware.ts` (redirige
por falta de sesión o de rol) y en `src/lib/auth/require.ts` (autoriza las rutas
de escritura revalidando el rol contra PostgreSQL).

| Ruta | `server` | `entity_lead` | `admin` | Sin sesión |
|---|---|---|---|---|
| `/` cabina + Mi avance | ✅ | ✅ | ✅ | ✅ cabina anónima #34, sin Mi avance |
| `/entidades` fábrica de escenarios | ❌ → `/` | ✅ | ❌ → `/impacto` | ❌ → `/login?next=…` |
| `/impacto` tablero | ❌ → `/` | ❌ → `/entidades` | ✅ | ❌ → `/login?next=…` |
| `POST /api/scenarios*` | 403 | 201/200 solo su entidad | 403 | 401 |
| `GET /api/dashboard`, `GET /api/entities` | 200 | 200 | 200 | 200 (agregados sin PII) |

Tras el login cada rol aterriza en su vista (`ROLE_HOME` en
`src/lib/auth/roles.ts`) y `?next=` solo se respeta si el rol puede verlo.

Si faltan `JWT_SECRET`/`AUTH_PEPPER` el login queda apagado y las páginas
vuelven al comportamiento previo a #52: la demo no se bloquea, pero nadie
puede iniciar sesión. Ese criterio de degradación es deliberado.

## Cuentas de demostración

`pnpm db:demo-users` siembra una cuenta por rol (documentos ficticios, sin PII)
y reescribe su contraseña en cada ejecución, así que el entorno es reproducible:

| Rol | Documento | Vista |
|---|---|---|
| `server` | `10203040` | `/` |
| `entity_lead` | `99887766` | `/entidades` |
| `admin` | `77665544` | `/impacto` |

La contraseña sale de `DEMO_USER_PASSWORD` (`.env.local`); **nunca** está escrita
en el código ni se commitea.

Con `DEMO_ACCOUNTS=1` y `NEXT_PUBLIC_APP_ENV` distinto de `"production"` (por ejemplo `demo` en Vercel durante la hackatón), la vista `/login` muestra
los **tres accesos de 1 clic** para el jurado. Los botones no simulan sesión ni reciben contraseñas en el cliente:
piden la lista de roles a `GET /api/auth/demo-accounts` (responde 404 si `NEXT_PUBLIC_APP_ENV=production` o si el flag está apagado) y autentican del lado servidor en `POST /api/auth/demo-login`, emitiendo la misma cookie `HttpOnly` contra las cuentas sembradas en PostgreSQL por `pnpm db:demo-users`.

## Esquema

`db/schema.sql` agrega, de forma idempotente:

- `users`: `id`, `document_hash` (único), `password_hash`, `display_alias`, `entity_id`, `role` (`server` | `entity_lead` | `admin`), `must_change_password` (por defecto `TRUE`), `created_at`, `updated_at`.
- `practice_sessions.user_id` con índice `idx_practice_sessions_user_id`.

El documento **nunca** se guarda en claro: solo `HMAC-SHA256(documento, AUTH_PEPPER)`.

## Aprovisionamiento

No hay auto-registro público: los usuarios se crean por script.

1. Crear un archivo de entrada con el arreglo de usuarios:

```json
[
  {
    "document": "10203040",
    "displayAlias": "Camila Rojas Red CADE",
    "entitySlug": "red-cade",
    "role": "server"
  },
  {
    "document": "99887766",
    "displayAlias": "Lider Habitat",
    "role": "entity_lead"
  }
]
```

2. Ejecutar, con el esquema ya aplicado (`pnpm db:schema`) y las variables cargadas:

```bash
pnpm users:provision                       # lee db/users.input.json
pnpm users:provision ruta/entrada.json ruta/salida.json
```

3. El script valida documento (6 a 10 dígitos), rol y que la entidad exista; genera contraseñas temporales con `crypto.randomInt`; inserta con `ON CONFLICT (document_hash) DO NOTHING` (idempotente: los usuarios existentes no se tocan) y escribe **solo los usuarios nuevos** con su contraseña temporal en `db/users.output.local.json`.

`db/users.input*.json` y `db/users.output*.json` están en `.gitignore`: las contraseñas temporales no se commitean.

## Endpoints

| Método y ruta | Sesión | Respuestas |
|---|---|---|
| `POST /api/auth/login` | No | 200 usuario sin PII · 400 formato · 401 credenciales · 503 sin configuración |
| `POST /api/auth/logout` | No | 200 y limpia la cookie |
| `GET /api/auth/me` | Sí | 200 usuario de la sesión · 401 |
| `POST /api/auth/change-password` | Sí | 200 · 400 nueva inválida o igual a la actual · 401 contraseña actual incorrecta |
| `GET /api/me/progress` | Sí | 200 `{ sessions, averageScore, streakDays, points }` · 401 · 503 sin base |

`POST /api/evaluate` acepta la sesión y guarda `user_id` junto a `participant_key`; si no hay sesión, todo sigue igual.

Además, `POST /api/scenarios` y `POST /api/scenarios/generate` exigen rol
`entity_lead` y solo aceptan el `entityId` de su propia entidad (la Alcaldía no
publica escenarios desde el producto actual). Responden 401 sin sesión, 403 con
otro rol u otra entidad, y se autorizan antes de gastar Firecrawl o Gemini.

### Cookie de sesión

`confia_session`, `HttpOnly`, `SameSite=Lax`, `Secure` en producción, `path=/`, 8 horas. Claims: `sub` (id de usuario), `role`, `entityId`, `mustChangePassword`, `iss: confia`, `aud: confia-session`.

### Contraseña temporal

`mustChangePassword: true` **no bloquea** el uso: la persona puede practicar con la contraseña autogenerada y cambiarla cuando quiera desde la interfaz. Al cambiarla, el flag pasa a `false` y la sesión se renueva.

## Puntos de Confianza

La issue no define la fórmula; la implementada es: **10 puntos por práctica, 15 si esa práctica promedia 7.5 o más**. Vive en `loadUserProgress` (`src/lib/repository.ts`) y es la única consulta que hay que cambiar si el equipo adopta otra regla. `/impacto` sigue mostrando agregados por entidad: nada de nombres, documentos ni rankings individuales.

## Detalles de seguridad que conviene no romper

- La verificación de contraseña usa `timingSafeEqual`.
- Si el documento no existe, el login compara igual contra un hash señuelo generado **al cargar el módulo** (no en la petición). Medido con calentamiento: 43 ms frente a 46 ms para un documento real, ratio 0.94; sin esto último la primera petición tardaba 26 veces más y delataba qué documentos existen.
- Nunca registrar documentos, contraseñas ni el contenido del formulario en logs.
- El formulario de `/login` usa `method="post"` y `action="/login"`: si alguien
  lo envía antes de que React hidrate, el navegador no puede dejar documento ni
  contraseña en la URL (un GET nativo los expondría en el historial).

## Verificación

```bash
pnpm test:auth      # pruebas unitarias de hashing, JWT y matriz de acceso por rol
pnpm typecheck && pnpm lint && pnpm build
pnpm test:smoke     # contra servidor vivo, con y sin auth configurada
SMOKE_PASSWORD=… pnpm test:smoke   # además inicia sesión para probar las rutas de escritura
pnpm test:e2e       # 22 pruebas E2E por rol con Playwright/Edge (ver abajo)
```

Para la prueba end-to-end hace falta PostgreSQL: `pnpm db:dev` (o `DATABASE_URL`
hosteada), `pnpm db:schema`, `pnpm db:seed`, `pnpm db:demo-users` y un servidor
con las variables cargadas. Flujo mínimo: login → `me` → `evaluate` autenticado →
`progress` → `change-password` → login con la contraseña nueva.

`pnpm test:e2e` (ver `tests/e2e-auth-roles.mjs`) recorre los tres roles, verifica
la redirección por vista, el 401/403 de las rutas de escritura, el scope por
entidad, la práctica completa con reporte, el progreso personal y el logout.
Usa `playwright-core` con el Microsoft Edge instalado y guarda capturas en
`artifacts/e2e/`; la contraseña sale de `DEMO_USER_PASSWORD`.
