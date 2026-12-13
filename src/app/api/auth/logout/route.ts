import { NextResponse } from "next/server";
import { clearSessionCookie } from "@/lib/auth/session";

const NO_STORE = { "Cache-Control": "no-store" };

export async function POST() {
  await clearSessionCookie();
  return NextResponse.json({ ok: true }, { headers: NO_STORE });
}
