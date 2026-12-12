import { NextResponse } from "next/server";
import { getMockDashboardResponse } from "@/lib/mocks";
import { DashboardResponseSchema } from "@/lib/schemas";

export const dynamic = "force-dynamic";

export async function GET() {
  const payload = DashboardResponseSchema.parse(getMockDashboardResponse());
  return NextResponse.json(payload, {
    headers: { "Cache-Control": "no-store" },
  });
}
