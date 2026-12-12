import { NextResponse } from "next/server";
import { getMockEntitiesResponse } from "@/lib/mocks";
import { EntitiesResponseSchema } from "@/lib/schemas";

export const dynamic = "force-dynamic";

export async function GET() {
  const payload = EntitiesResponseSchema.parse(getMockEntitiesResponse());
  return NextResponse.json(payload, {
    headers: { "Cache-Control": "no-store" },
  });
}
