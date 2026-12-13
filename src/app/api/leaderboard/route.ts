import { NextResponse } from "next/server";
import { guardApi } from "@/lib/auth/require";
import { isDatabaseConfigured } from "@/lib/db";
import { LeaderboardResponseSchema } from "@/lib/leaderboard";
import { getMockLeaderboardResponse } from "@/lib/mocks";
import { resolveParticipant } from "@/lib/participant";
import { loadLeaderboardFromDatabase } from "@/lib/repository";

export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store" } as const;

/**
 * Cuadro de Honor y progreso personal por cursos/entidad (Ley 1581: únicamente
 * alias institucionales de práctica y agregados; cero documentos o PII).
 */
export async function GET(req: Request) {
  const guard = await guardApi();
  if (!guard.ok) return guard.response;

  const participant = resolveParticipant(req);
  const participantKey = participant.isNew ? null : participant.key;
  const userId = guard.user?.id ?? null;
  const fallbackAlias = guard.user?.displayAlias ?? null;

  if (!isDatabaseConfigured()) {
    return NextResponse.json(
      LeaderboardResponseSchema.parse(
        getMockLeaderboardResponse({ participantKey, fallbackAlias })
      ),
      { headers: NO_STORE }
    );
  }

  try {
    const payload = await loadLeaderboardFromDatabase({
      userId,
      participantKey,
      fallbackAlias,
    });
    return NextResponse.json(LeaderboardResponseSchema.parse(payload), {
      headers: NO_STORE,
    });
  } catch (err) {
    console.error("[/api/leaderboard] Error leyendo PostgreSQL; fallback mock:", err);
    return NextResponse.json(
      LeaderboardResponseSchema.parse(
        getMockLeaderboardResponse({ participantKey, fallbackAlias })
      ),
      { headers: NO_STORE }
    );
  }
}
