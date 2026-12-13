import { NextResponse, type NextRequest } from "next/server";
import { getAuthConfig } from "@/lib/auth/config";
import { SESSION_COOKIE } from "@/lib/auth/constants";
import { verifySessionToken } from "@/lib/auth/jwt";
import { canAccess, homePathForRole, rolesForPath } from "@/lib/auth/roles";

/**
 * Corte en el borde: manda a /login cuando falta sesión y a la vista propia
 * cuando el rol no corresponde. No consulta PostgreSQL (no es posible en edge);
 * la revalidación con base y la autorización de escritura viven en
 * `guardApi` (src/lib/auth/require.ts).
 */
export const config = {
  matcher: ["/", "/login", "/entidades/:path*", "/impacto/:path*"],
};

function withNoStoreHeaders(response: NextResponse): NextResponse {
  response.headers.set(
    "Cache-Control",
    "private, no-store, no-cache, must-revalidate"
  );
  response.headers.set("Pragma", "no-cache");
  response.headers.set("Expires", "0");
  response.headers.set("Vary", "Cookie");
  return response;
}

export async function middleware(req: NextRequest): Promise<NextResponse> {
  const authConfig = getAuthConfig();

  // Sin secretos no hay login posible: se conserva el comportamiento previo
  // (#34) en lugar de dejar al usuario en un bucle de redirecciones a /login.
  if (!authConfig) {
    return NextResponse.next();
  }

  const token = req.cookies.get(SESSION_COOKIE)?.value;
  const claims = token
    ? await verifySessionToken(token, authConfig.jwtSecret)
    : null;

  const { pathname } = req.nextUrl;

  if (pathname === "/login" || pathname === "/login/") {
    if (claims) {
      return withNoStoreHeaders(
        NextResponse.redirect(new URL(homePathForRole(claims.role), req.url))
      );
    }
    return withNoStoreHeaders(NextResponse.next());
  }

  if (!rolesForPath(pathname)) {
    return NextResponse.next();
  }

  if (!claims) {
    const loginUrl = new URL("/login", req.url);
    if (pathname !== "/") {
      loginUrl.searchParams.set("next", `${pathname}${req.nextUrl.search}`);
    }
    return withNoStoreHeaders(NextResponse.redirect(loginUrl));
  }

  if (!canAccess(claims.role, pathname)) {
    return withNoStoreHeaders(
      NextResponse.redirect(new URL(homePathForRole(claims.role), req.url))
    );
  }

  return withNoStoreHeaders(NextResponse.next());
}
