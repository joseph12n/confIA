import { NextResponse } from "next/server";
import { UserProgressSchema } from "@/lib/auth/contracts";
import { guardApi } from "@/lib/auth/require";
import { loadUserProgress } from "@/lib/repository";

export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store" };

export async function GET() {
  const auth = await guardApi();
  if (!auth.ok) {
    return auth.response;
  }

  // Sin configuración de auth no hay sesión posible: se responde 401 como antes.
  if (!auth.user) {
    return NextResponse.json(
      { error: "Necesitas una sesión activa." },
      { status: 401, headers: NO_STORE }
    );
  }

  const progress = await loadUserProgress(auth.user.id);
  return NextResponse.json(UserProgressSchema.parse(progress), {
    headers: NO_STORE,
  });
}
