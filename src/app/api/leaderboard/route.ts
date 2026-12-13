import { NextResponse } from "next/server";
import { readSessionClaims } from "@/lib/auth/session";
import { isDatabaseConfigured } from "@/lib/db";
import { LeaderboardResponseSchema } from "@/lib/leaderboard";
import { getMockLeaderboardResponse } from "@/lib/mocks";
import { resolveParticipant } from "@/lib/participant";
import { findUserById, loadLeaderboardFromDatabase } from "@/lib/repository";

export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store" } as const;

async function resolveFallbackAlias(userId: string | null): Promise<string | null> {
  if (!userId || !isDatabaseConfigured()) return null;
  try {
    return (await findUserById(userId))?.displayAlias ?? null;
  } catch {
    return null;
  }
}

/**
 * Cuadro de Honor y progreso personal por cursos/entidad (Ley 1581: únicamente
 * alias institucionales de práctica y agregados; cero documentos o PII).
 */
export async function GET(req: Request) {
  const participant = resolveParticipant(req);
  const participantKey = participant.isNew ? null : participant.key;

  let userId: string | null = null;
  try {
    userId = (await readSessionClaims())?.userId ?? null;
  } catch {
    userId = null;
  }

  const fallbackAlias = await resolveFallbackAlias(userId);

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
