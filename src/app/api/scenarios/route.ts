import { NextResponse } from "next/server";
import { createScenario } from "@/lib/catalog";
import { guardApi } from "@/lib/auth/require";
import {
  CreateScenarioRequestSchema,
  CreateScenarioResponseSchema,
} from "@/lib/schemas";

const NO_STORE = { "Cache-Control": "no-store" } as const;

export async function POST(req: Request) {
  const auth = await guardApi(["entity_lead"]);
  if (!auth.ok) {
    return auth.response;
  }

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

    // Un líder de entidad solo publica en su entidad; la Alcaldía, en cualquiera.
    if (
      auth.user &&
      auth.user.role !== "admin" &&
      (!auth.user.entityId || auth.user.entityId !== parsed.data.entityId)
    ) {
      return NextResponse.json(
        { error: "Solo puedes publicar escenarios de tu entidad." },
        { status: 403, headers: NO_STORE }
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
