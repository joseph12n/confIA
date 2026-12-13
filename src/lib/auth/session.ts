import { cookies } from "next/headers";
import { getAuthConfig } from "@/lib/auth/config";
import { SESSION_COOKIE } from "@/lib/auth/constants";
import {
  SESSION_DURATION_SECONDS,
  signSessionToken,
  verifySessionToken,
  type SessionClaims,
} from "@/lib/auth/jwt";

export { SESSION_COOKIE };

const COOKIE_BASE = {
  httpOnly: true,
  sameSite: "lax",
  path: "/",
  secure: process.env.NODE_ENV === "production",
} as const;

/** Opciones con las que esta app escribe la cookie de sesión. */
export interface SessionCookieOptions {
  httpOnly: boolean;
  sameSite: "lax";
  path: string;
  secure: boolean;
  maxAge: number;
}

/** Lo único que la sesión necesita del almacén de cookies de Next. */
export interface SessionCookieStore {
  get(name: string): { value: string } | undefined;
  set(name: string, value: string, options: SessionCookieOptions): void;
}

/**
 * Seam de test: en producción siempre delega en `cookies()` de `next/headers`, que
 * solo existe dentro de un request scope de Next. `setSessionCookieStore` permite
 * sustituirlo en tests in-process sin tocar los handlers ni relajar los atributos de
 * la cookie. Con `null` se restaura el acceso real.
 */
let readCookieStore: () => Promise<SessionCookieStore> = () => cookies();

export function setSessionCookieStore(
  store: (() => Promise<SessionCookieStore>) | null
): void {
  readCookieStore = store ?? (() => cookies());
}

export async function readSessionClaims(): Promise<SessionClaims | null> {
  const config = getAuthConfig();
  if (!config) {
    return null;
  }

  const token = (await readCookieStore()).get(SESSION_COOKIE)?.value;
  if (!token) {
    return null;
  }

  return verifySessionToken(token, config.jwtSecret);
}

export async function setSessionCookie(
  claims: SessionClaims
): Promise<boolean> {
  const config = getAuthConfig();
  if (!config) {
    return false;
  }

  const token = await signSessionToken(claims, config.jwtSecret);
  (await readCookieStore()).set(SESSION_COOKIE, token, {
    ...COOKIE_BASE,
    maxAge: SESSION_DURATION_SECONDS,
  });
  return true;
}

export async function clearSessionCookie(): Promise<void> {
  (await readCookieStore()).set(SESSION_COOKIE, "", {
    ...COOKIE_BASE,
    maxAge: 0,
  });
}

export function toSessionClaims(user: {
  id: string;
  role: SessionClaims["role"];
  entityId: string | null;
  mustChangePassword: boolean;
}): SessionClaims {
  return {
    userId: user.id,
    role: user.role,
    entityId: user.entityId,
    mustChangePassword: user.mustChangePassword,
  };
}
