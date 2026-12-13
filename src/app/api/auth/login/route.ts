import { NextResponse } from "next/server";
import { LoginRequestSchema, SessionUserSchema } from "@/lib/auth/contracts";
import { getAuthConfig } from "@/lib/auth/config";
import { hashDocument, verifyPassword } from "@/lib/auth/password";
import { setSessionCookie, toSessionClaims } from "@/lib/auth/session";
import { isDatabaseConfigured } from "@/lib/db";
import { findUserByDocumentHash } from "@/lib/repository";

const NO_STORE = { "Cache-Control": "no-store" };

const DUMMY_PASSWORD_HASH =
  "scrypt:9d3f9f1d1c1b0a090807060504030201:9c1f7e5a4b3d2c1b0a9f8e7d6c5b4a39281706f5e4d3c2b1a09f8e7d6c5b4a39281706f5e4d3c2b1a09f8e7d6c5b4a39281706f5";

export async function POST(req: Request) {
  if (!getAuthConfig()) {
    return NextResponse.json(
      { error: "La autenticación no está configurada en este entorno." },
      { status: 503, headers: NO_STORE }
    );
  }

  if (!isDatabaseConfigured()) {
    return NextResponse.json(
      { error: "La autenticación requiere la base de datos compartida." },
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

  const parsed = LoginRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Documento o contraseña con formato inválido." },
      { status: 400, headers: NO_STORE }
    );
  }

  const config = getAuthConfig();
  const user = await findUserByDocumentHash(
    hashDocument(parsed.data.document, config!.pepper)
  );

  if (!user) {
    await verifyPassword(parsed.data.password, DUMMY_PASSWORD_HASH);
    return NextResponse.json(
      { error: "Documento o contraseña incorrectos." },
      { status: 401, headers: NO_STORE }
    );
  }

  const isValid = await verifyPassword(parsed.data.password, user.passwordHash);
  if (!isValid) {
    return NextResponse.json(
      { error: "Documento o contraseña incorrectos." },
      { status: 401, headers: NO_STORE }
    );
  }

  const claims = toSessionClaims(user);
  const cookieSet = await setSessionCookie(claims);
  if (!cookieSet) {
    return NextResponse.json(
      { error: "No fue posible iniciar la sesión." },
      { status: 500, headers: NO_STORE }
    );
  }

  const payload = SessionUserSchema.parse({
    id: user.id,
    displayAlias: user.displayAlias,
    entityId: user.entityId,
    role: user.role,
    mustChangePassword: user.mustChangePassword,
  });

  return NextResponse.json(payload, { headers: NO_STORE });
}
