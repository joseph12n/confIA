import { NextResponse } from "next/server";
import { buildSessionCookieOptions, isHttpsRequest } from "@/lib/auth";

export async function POST(req: Request) {
  const res = NextResponse.json(
    { ok: true },
    { status: 200, headers: { "Cache-Control": "no-store" } }
  );
  res.cookies.set({
    ...buildSessionCookieOptions(0, isHttpsRequest(req)),
    value: "",
  });
  return res;
}
