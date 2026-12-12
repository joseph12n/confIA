import { NextResponse } from "next/server";
import {
  buildSessionCookieOptions,
  createSessionToken,
  getRoleHomePath,
  hashDocument,
  isHttpsRequest,
  verifyPassword,
} from "@/lib/auth";
import { findUserByDocumentHash } from "@/lib/auth-store";
import {
  AuthSuccessResponseSchema,
  LoginRequestSchema,
} from "@/lib/schemas";

export async function POST(req: Request) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { error: "El cuerpo de la solicitud no es JSON válido." },
      { status: 400 }
    );
  }

  const parsed = LoginRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error:
          parsed.error.issues[0]?.message ??
          "Documento o contraseña inválidos.",
      },
      { status: 400 }
    );
  }

  try {
    const documentHash = hashDocument(parsed.data.document);
    const stored = await findUserByDocumentHash(documentHash);

    if (!stored || !verifyPassword(parsed.data.password, stored.passwordHash)) {
      return NextResponse.json(
        { error: "Documento o contraseña incorrectos." },
        { status: 401 }
      );
    }

    const payload = AuthSuccessResponseSchema.parse({
      user: {
        id: stored.id,
        displayName: stored.displayName,
        role: stored.role,
        entityId: stored.entityId,
        entityName: stored.entityName,
        verifiedInstitution: stored.verifiedInstitution,
        points: stored.points,
        sessionsCompleted: stored.sessionsCompleted,
        streakDays: stored.streakDays,
      },
      redirectTo: getRoleHomePath(stored.role),
    });

    const res = NextResponse.json(payload, {
      status: 200,
      headers: { "Cache-Control": "no-store" },
    });
    const token = createSessionToken(stored.id, stored.role);
    res.cookies.set({
      ...buildSessionCookieOptions(undefined, isHttpsRequest(req)),
      value: token,
    });
    return res;
  } catch (err) {
    console.error("[/api/auth/login] Error inesperado:", err);
    return NextResponse.json(
      { error: "No fue posible iniciar sesión." },
      { status: 500 }
    );
  }
}
