import { NextResponse } from "next/server";
import { ChangePasswordRequestSchema } from "@/lib/auth/contracts";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import { readSessionClaims, setSessionCookie } from "@/lib/auth/session";
import { findUserById, updateUserPassword } from "@/lib/repository";

const NO_STORE = { "Cache-Control": "no-store" };

export async function POST(req: Request) {
  const claims = await readSessionClaims();
  if (!claims) {
    return NextResponse.json(
      { error: "Necesitas una sesión activa." },
      { status: 401, headers: NO_STORE }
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

  const parsed = ChangePasswordRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "La contraseña nueva debe tener al menos 8 caracteres." },
      { status: 400, headers: NO_STORE }
    );
  }

  if (parsed.data.newPassword === parsed.data.currentPassword) {
    return NextResponse.json(
      { error: "La contraseña nueva debe ser distinta de la actual." },
      { status: 400, headers: NO_STORE }
    );
  }

  const user = await findUserById(claims.userId);
  if (!user) {
    return NextResponse.json(
      { error: "La sesión ya no es válida." },
      { status: 401, headers: NO_STORE }
    );
  }

  const matches = await verifyPassword(parsed.data.currentPassword, user.passwordHash);
  if (!matches) {
    return NextResponse.json(
      { error: "La contraseña actual no coincide." },
      { status: 401, headers: NO_STORE }
    );
  }

  const passwordHash = await hashPassword(parsed.data.newPassword);
  await updateUserPassword(user.id, passwordHash);

  const cookieSet = await setSessionCookie({
    userId: user.id,
    role: user.role,
    entityId: user.entityId,
    mustChangePassword: false,
  });

  if (!cookieSet) {
    return NextResponse.json(
      { error: "Contraseña actualizada, pero no fue posible renovar la sesión." },
      { status: 500, headers: NO_STORE }
    );
  }

  return NextResponse.json(
    { ok: true, mustChangePassword: false },
    { headers: NO_STORE }
  );
}
