import { NextResponse } from "next/server";
import { listEntitiesAndScenarios } from "@/lib/catalog";
import { EntitiesResponseSchema } from "@/lib/schemas";

export const dynamic = "force-dynamic";

export async function GET() {
  const payload = EntitiesResponseSchema.parse(
    await listEntitiesAndScenarios()
  );
  return NextResponse.json(payload, {
    headers: { "Cache-Control": "no-store" },
  });
}
