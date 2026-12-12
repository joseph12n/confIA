import { NextResponse } from "next/server";
import { createMockScenario } from "@/lib/mocks";
import {
  CreateScenarioRequestSchema,
  CreateScenarioResponseSchema,
} from "@/lib/schemas";

export async function POST(req: Request) {
  try {
    const body: unknown = await req.json();
    const parsed = CreateScenarioRequestSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Solicitud inválida para /api/scenarios.",
          issues: parsed.error.flatten(),
        },
        { status: 400 }
      );
    }

    const created = CreateScenarioResponseSchema.parse(
      createMockScenario(parsed.data)
    );

    return NextResponse.json(created, {
      status: 201,
      headers: { "Cache-Control": "no-store" },
    });
  } catch {
    return NextResponse.json(
      { error: "No fue posible publicar el escenario." },
      { status: 500 }
    );
  }
}
