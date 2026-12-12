import { NextResponse } from "next/server";
import { generateCitizenTurn } from "@/lib/ai/citizen";
import { getMockChatResponse, getMockStore } from "@/lib/mocks";
import { ChatRequestSchema, ChatResponseSchema } from "@/lib/schemas";

export async function POST(req: Request) {
  try {
    const body: unknown = await req.json();
    const parsed = ChatRequestSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Solicitud inválida para /api/chat.",
          issues: parsed.error.flatten(),
        },
        { status: 400 }
      );
    }

    const store = getMockStore();
    const entity = store.entities.find((e) => e.id === parsed.data.entityId);
    const scenario = store.scenarios.find(
      (s) => s.id === parsed.data.scenarioId
    );

    const aiReply =
      entity && scenario
        ? await generateCitizenTurn({
            entityName: entity.name,
            tramiteContext: scenario.tramiteContext,
            citizenPersona: scenario.citizenPersona,
            transcript: parsed.data.transcript,
          })
        : null;

    const response = ChatResponseSchema.parse(
      aiReply ?? getMockChatResponse(parsed.data)
    );

    return NextResponse.json(response, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch {
    return NextResponse.json(
      { error: "No fue posible procesar el turno del ciudadano." },
      { status: 500 }
    );
  }
}
