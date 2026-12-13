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

## Interfaz (issue #54)

| Ruta | Qué hace | Sin sesión |
|---|---|---|
| `/login` | Formulario documento + contraseña (`POST /api/auth/login`). Redirige por rol: `server` → `/`, `entity_lead` → `/entidades`, `admin` → `/impacto`. Si el login responde **503**, muestra el motivo y el enlace para practicar sin sesión. | Es la vista de entrada; no hay registro público. |
| `/perfil` | `GET /api/auth/me` + `GET /api/me/progress`: prácticas, promedio propio, racha y Puntos de Confianza, con `tabular-nums`. Incluye el formulario de cambio de contraseña. | Invita a iniciar sesión; la práctica sigue disponible. |
| Header (`RoleHeader`) | Con sesión muestra alias, rol, *Mi perfil*, *Cambiar contraseña* y *Cerrar sesión*. Sin sesión muestra un botón discreto *Iniciar sesión*. | Modo respaldo `participant_key` (#34). |

Con `mustChangePassword: true` el header muestra una banda ámbar **no bloqueante** (`#FFFBEB` / `#FDE68A`) con botón directo *Cambiar contraseña*; al cambiarla, la banda desaparece sin recargar la página.

### Detalle de implementación

- `src/lib/auth/client.ts` concentra las llamadas a los endpoints, la validación espejo del formulario y el mapeo rol → ruta; `src/lib/auth/use-session.ts` expone la sesión a los componentes cliente.
- El header vive en `app/layout.tsx` y sobrevive a la navegación cliente, por eso login, logout y cambio de contraseña emiten el evento `confia:session-changed`, que hace que el header vuelva a consultar `GET /api/auth/me`.
- Toda cifra del panel usa `tabular-nums`; los errores se anuncian en regiones `aria-live` y todos los campos tienen `label` asociado.

## Verificación

```bash
pnpm test:auth      # 20 pruebas unitarias de hashing, JWT y claims
pnpm typecheck && pnpm lint && pnpm build
pnpm test:smoke     # 7/7 contra servidor vivo, con y sin auth configurada
```

Para la prueba end-to-end hace falta PostgreSQL: `pnpm db:schema`, `pnpm db:seed`, `pnpm users:provision` y un servidor con las variables cargadas. Flujo mínimo: login → `me` → `evaluate` autenticado → `progress` → `change-password` → login con la contraseña nueva.
