import { NextResponse } from "next/server";
import { isAuthConfigured } from "@/lib/auth/config";
import type { UserRole } from "@/lib/auth/jwt";
import { readSessionClaims } from "@/lib/auth/session";
import { isDatabaseConfigured } from "@/lib/db";
import { findUserById, type AuthUserRecord } from "@/lib/repository";

const NO_STORE = { "Cache-Control": "no-store" } as const;

export type ApiGuardResult =
  | { ok: true; user: AuthUserRecord | null }
  | { ok: false; response: NextResponse };

function deny(status: 401 | 403 | 503, error: string): ApiGuardResult {
  return {
    ok: false,
    response: NextResponse.json({ error }, { status, headers: NO_STORE }),
  };
}

/**
 * Autoridad real de las rutas de API.
 *
 * - Revalida el usuario contra PostgreSQL: el rol se lee de la base, no del
 *   claim firmado, para que un cambio de rol o un usuario borrado apliquen de
 *   inmediato (el JWT vive 8 h).
 * - Sin `JWT_SECRET`/`AUTH_PEPPER` no hay login posible: la demo sigue
 *   funcionando como antes de #52 (`user: null`) y las rutas de lectura no
 *   cambian. Ese es el mismo criterio de degradación limpia de AGENTS.md §4.4.
 */
export async function guardApi(
  allowed?: readonly UserRole[]
): Promise<ApiGuardResult> {
  if (!isAuthConfigured()) {
    return { ok: true, user: null };
  }

  const claims = await readSessionClaims();
  if (!claims) {
    return deny(401, "Necesitas una sesión activa.");
  }

  if (!isDatabaseConfigured()) {
    return deny(503, "Esta acción requiere la base de datos compartida.");
  }

  const user = await findUserById(claims.userId);
  if (!user) {
    return deny(401, "La sesión ya no es válida.");
  }

  if (allowed && allowed.length > 0 && !allowed.includes(user.role)) {
    return deny(403, "Tu rol no permite esta acción.");
  }

  return { ok: true, user };
}
