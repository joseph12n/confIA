import type { UserRole } from "@/lib/auth/jwt";

/** Páginas reales de la aplicación. */
export type PagePath = "/" | "/login" | "/entidades" | "/impacto";

export const ROLE_LABELS: Record<UserRole, string> = {
  server: "Servidor Público",
  entity_lead: "Líder de Entidad",
  admin: "Alcaldía de Bogotá",
};

/** Vista inicial de cada rol después de iniciar sesión. */
export const ROLE_HOME: Record<UserRole, PagePath> = {
  server: "/",
  entity_lead: "/entidades",
  admin: "/impacto",
};

/**
 * Matriz de acceso por página.
 *
 * `null` = pública. La cabina `/` sigue siendo pública a propósito: la
 * identidad anónima (#34) permite practicar sin cuenta y es la que sostiene
 * los agregados de `/impacto`. El login seccionado (#52) solo agrega vistas
 * privadas encima, nunca las quita.
 */
export const PAGE_ROLES: Record<PagePath, readonly UserRole[] | null> = {
  "/": ["server", "entity_lead", "admin"],
  "/login": null,
  "/entidades": ["entity_lead"],
  "/impacto": ["admin"],
};

const PAGE_PATHS = Object.keys(PAGE_ROLES) as PagePath[];

function normalizePath(pathname: string): string {
  if (pathname.length > 1 && pathname.endsWith("/")) {
    return pathname.slice(0, -1);
  }
  return pathname;
}

/**
 * Rol exigido por una ruta, o `null` si es pública (o desconocida).
 * Coincide por segmento: `/entidades` también cubre `/entidades/algo`.
 */
export function rolesForPath(pathname: string): readonly UserRole[] | null {
  const normalized = normalizePath(pathname);
  const match = PAGE_PATHS.find((path) =>
    path === "/"
      ? normalized === "/"
      : normalized === path || normalized.startsWith(`${path}/`)
  );
  return match ? PAGE_ROLES[match] : null;
}

/** ¿Esta ruta exige sesión con un rol concreto? */
export function isProtectedPath(pathname: string): boolean {
  return rolesForPath(pathname) !== null;
}

/** ¿El rol (o la ausencia de sesión) puede ver esta ruta? */
export function canAccess(
  role: UserRole | null,
  pathname: string
): boolean {
  const allowed = rolesForPath(pathname);
  if (!allowed) {
    return true;
  }
  return role !== null && allowed.includes(role);
}

/** Vista inicial del rol; sin sesión, la pantalla de inicio de sesión. */
export function homePathForRole(role: UserRole | null): PagePath {
  return role ? ROLE_HOME[role] : "/login";
}

export function isUserRole(value: unknown): value is UserRole {
  return value === "server" || value === "entity_lead" || value === "admin";
}

/**
 * Destino tras un login correcto: respeta `?next=` solo si el rol puede verlo.
 * Evita el open redirect exigiendo una ruta relativa propia.
 */
export function resolvePostLoginPath(
  role: UserRole,
  requestedNext: string | null
): string {
  if (requestedNext && requestedNext.startsWith("/") && !requestedNext.startsWith("//")) {
    const pathname = requestedNext.split(/[?#]/)[0];
    if (canAccess(role, pathname)) {
      return requestedNext;
    }
  }
  return ROLE_HOME[role];
}
