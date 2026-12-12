import { NextResponse } from "next/server";
import { generateScenarioDraft } from "@/lib/ai/claude";
import { scrapeOfficialUrl, truncateOfficialContent } from "@/lib/ai/firecrawl";
import { generateMockScenarioDraft, getMockStore } from "@/lib/mocks";
import {
  GenerateScenarioRequestSchema,
  ScenarioDraftSchema,
} from "@/lib/schemas";

export const maxDuration = 30;

export async function POST(req: Request) {
  try {
    const body: unknown = await req.json();
    const parsed = GenerateScenarioRequestSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Solicitud inválida para /api/scenarios/generate.",
          issues: parsed.error.flatten(),
        },
        { status: 400 }
      );
    }

    const store = getMockStore();
    const entity =
      store.entities.find((e) => e.id === parsed.data.entityId) ??
      store.entities[0];

    let sourceContent = parsed.data.rawText ?? "";
    let sourceMode: "firecrawl" | "text" | "mock" =
      parsed.data.sourceType === "text" ? "text" : "mock";

    if (parsed.data.sourceType === "url" && parsed.data.sourceUrl) {
      const scraped = await scrapeOfficialUrl(parsed.data.sourceUrl);
      if (scraped) {
        sourceContent = scraped;
        sourceMode = "firecrawl";
      }
    }

    const boundedContent = truncateOfficialContent(sourceContent);
    const aiDraft = boundedContent
      ? await generateScenarioDraft({
          entityName: entity.name,
          sourceContent: boundedContent,
          sourceUrl: parsed.data.sourceUrl ?? null,
        })
      : null;

    const draft = aiDraft
      ? ScenarioDraftSchema.parse({
          ...aiDraft,
          sourceUrl: parsed.data.sourceUrl ?? null,
          sourceMode,
        })
      : ScenarioDraftSchema.parse(generateMockScenarioDraft(parsed.data));

    return NextResponse.json(draft, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch {
    return NextResponse.json(
      { error: "No fue posible generar el borrador de escenario." },
      { status: 500 }
    );
  }
}
