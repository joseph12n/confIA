import { NextResponse } from "next/server";
import { getSessionFromRequest } from "@/lib/auth";
import { findUserById } from "@/lib/auth-store";
import { AuthMeResponseSchema } from "@/lib/schemas";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const session = getSessionFromRequest(req);
  if (!session) {
    return NextResponse.json(
      AuthMeResponseSchema.parse({ authenticated: false, user: null }),
      { headers: { "Cache-Control": "no-store" } }
    );
  }

  const user = await findUserById(session.uid);
  if (!user) {
    return NextResponse.json(
      AuthMeResponseSchema.parse({ authenticated: false, user: null }),
      { headers: { "Cache-Control": "no-store" } }
    );
  }

  return NextResponse.json(
    AuthMeResponseSchema.parse({ authenticated: true, user }),
    { headers: { "Cache-Control": "no-store" } }
  );
}
