import { NextResponse } from "next/server";
import { SessionUserSchema } from "@/lib/auth/contracts";
import { readSessionClaims } from "@/lib/auth/session";
import { findUserById } from "@/lib/repository";

export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store" };

export async function GET() {
  const claims = await readSessionClaims();
  if (!claims) {
    return NextResponse.json(
      { error: "No hay sesión activa." },
      { status: 401, headers: NO_STORE }
    );
  }

  const user = await findUserById(claims.userId);
  if (!user) {
    return NextResponse.json(
      { error: "La sesión ya no es válida." },
      { status: 401, headers: NO_STORE }
    );
  }

  const payload = SessionUserSchema.parse({
    id: user.id,
    displayAlias: user.displayAlias,
    entityId: user.entityId,
    entityName: user.entityName,
    role: user.role,
    mustChangePassword: user.mustChangePassword,
  });

  return NextResponse.json(payload, { headers: NO_STORE });
}
