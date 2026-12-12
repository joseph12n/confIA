import { NextResponse } from "next/server";
import { createScenario } from "@/lib/catalog";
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

    const created = await createScenario(parsed.data);
    if (!created) {
      return NextResponse.json(
        { error: "La entidad no existe en el catálogo." },
        { status: 404 }
      );
    }

    return NextResponse.json(CreateScenarioResponseSchema.parse(created), {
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
