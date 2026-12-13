import { NextResponse } from "next/server";
import { guardApi } from "@/lib/auth/require";
import { isDatabaseConfigured } from "@/lib/db";
import { getMockRoadmapProgress } from "@/lib/mocks";
import { resolveParticipant } from "@/lib/participant";
import { loadRoadmapProgressFromDatabase } from "@/lib/repository";
import { RoadmapSummarySchema } from "@/lib/schemas";

export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store" };

export async function GET(req: Request) {
  const guard = await guardApi();
  if (!guard.ok) return guard.response;

  const participant = resolveParticipant(req);
  const participantKey = participant.isNew ? null : participant.key;
  const userId = guard.user?.id ?? null;

  if (!isDatabaseConfigured()) {
    return NextResponse.json(
      RoadmapSummarySchema.parse(getMockRoadmapProgress(participantKey)),
      { headers: NO_STORE }
    );
  }

  try {
    const progress = await loadRoadmapProgressFromDatabase({
      userId,
      participantKey,
    });
    return NextResponse.json(RoadmapSummarySchema.parse(progress), {
      headers: NO_STORE,
    });
  } catch (err) {
    console.error("[/api/roadmap] Error consultando progreso; fallback mock:", err);
    return NextResponse.json(
      RoadmapSummarySchema.parse(getMockRoadmapProgress(participantKey)),
      { headers: NO_STORE }
    );
  }
}
