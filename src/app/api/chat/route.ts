import { NextResponse } from "next/server";
import { guardApi } from "@/lib/auth/require";
import { generateCitizenTurn } from "@/lib/ai/citizen";
import { resolvePracticeContext } from "@/lib/catalog";
import { getMockChatResponse } from "@/lib/mocks";
import { ChatRequestSchema, ChatResponseSchema } from "@/lib/schemas";

export async function POST(req: Request) {
  const guard = await guardApi();
  if (!guard.ok) return guard.response;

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

    const context = await resolvePracticeContext(
      parsed.data.entityId,
      parsed.data.scenarioId
    );

    const aiReply = context
      ? await generateCitizenTurn({
          entityName: context.entity.name,
          tramiteContext: context.scenario.tramiteContext,
          citizenPersona: context.scenario.citizenPersona,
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
