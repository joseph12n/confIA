import { NextResponse } from "next/server";
import { UserProgressSchema } from "@/lib/auth/contracts";
import { readSessionClaims } from "@/lib/auth/session";
import { isDatabaseConfigured } from "@/lib/db";
import { loadUserProgress } from "@/lib/repository";

export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store" };

export async function GET() {
  const claims = await readSessionClaims();
  if (!claims) {
    return NextResponse.json(
      { error: "Necesitas una sesión activa." },
      { status: 401, headers: NO_STORE }
    );
  }

  if (!isDatabaseConfigured()) {
    return NextResponse.json(
      { error: "El progreso personal requiere la base de datos compartida." },
      { status: 503, headers: NO_STORE }
    );
  }

  const progress = await loadUserProgress(claims.userId);
  return NextResponse.json(UserProgressSchema.parse(progress), {
    headers: NO_STORE,
  });
}
