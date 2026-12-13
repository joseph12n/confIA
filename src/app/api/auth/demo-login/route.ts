import { NextResponse } from "next/server";
import { getAuthConfig } from "@/lib/auth/config";
import { SessionUserSchema } from "@/lib/auth/contracts";
import {
  findDemoAccountByRole,
  isDemoAccountsEnabled,
} from "@/lib/auth/demo-accounts";
import { hashDocument } from "@/lib/auth/password";
import { isUserRole } from "@/lib/auth/roles";
import { setSessionCookie, toSessionClaims } from "@/lib/auth/session";
import { isDatabaseConfigured } from "@/lib/db";
import { findUserByDocumentHash } from "@/lib/repository";

export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store" } as const;

/**
 * Autentica del lado servidor una cuenta demo sembrada por `pnpm db:demo-users`,
 * emitiendo la misma cookie `HttpOnly` que `POST /api/auth/login` sin enviar
 * nunca `DEMO_USER_PASSWORD` al navegador.
 */
export async function POST(req: Request) {
  if (!isDemoAccountsEnabled()) {
    return NextResponse.json(
      { error: "Acceso demo no habilitado en este entorno." },
      { status: 404, headers: NO_STORE }
    );
  }

  const config = getAuthConfig();
  if (!config || !isDatabaseConfigured()) {
    return NextResponse.json(
      { error: "La autenticación demo requiere auth y base de datos configuradas." },
      { status: 503, headers: NO_STORE }
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { error: "El cuerpo de la solicitud no es JSON válido." },
      { status: 400, headers: NO_STORE }
    );
  }

  const roleValue =
    typeof body === "object" && body !== null
      ? (body as Record<string, unknown>).role
      : undefined;

  if (!isUserRole(roleValue)) {
    return NextResponse.json(
      { error: "Rol demo inválido." },
      { status: 400, headers: NO_STORE }
    );
  }

  const account = findDemoAccountByRole(roleValue);
  if (!account) {
    return NextResponse.json(
      { error: "Cuenta demo no encontrada." },
      { status: 404, headers: NO_STORE }
    );
  }

  const user = await findUserByDocumentHash(
    hashDocument(account.document, config.pepper)
  );
  if (!user) {
    return NextResponse.json(
      { error: "Cuenta demo no sembrada. Ejecuta pnpm db:demo-users." },
      { status: 404, headers: NO_STORE }
    );
  }

  await setSessionCookie(toSessionClaims(user));

  const sessionUser = SessionUserSchema.parse({
    id: user.id,
    displayAlias: user.displayAlias,
    entityId: user.entityId,
    entityName: user.entityName,
    role: user.role,
    mustChangePassword: user.mustChangePassword,
  });

  return NextResponse.json(sessionUser, { status: 200, headers: NO_STORE });
}
