import { NextResponse } from "next/server";
import { guardApi } from "@/lib/auth/require";
import { isDatabaseConfigured } from "@/lib/db";
import { demoDocumentHashes } from "@/lib/demo-exclusion";
import {
  calendarDay,
  loadUsageFilterOptions,
  loadUsageInputFromDatabase,
} from "@/lib/repository";
import {
  ACTIVITY_DAYS,
  buildUsageResponse,
  parseUsageFilters,
  UsageResponseSchema,
} from "@/lib/uso";

export const dynamic = "force-dynamic";

/**
 * Uso de ConfIA: prácticas reales (sin semilla, cohorte sintética ni cuentas
 * demo), solo agregados. Admin. Dueño: Juan Felipe.
 */
export function GET(): Promise<NextResponse>;
export function GET(req: Request): Promise<NextResponse>;
export async function GET(req?: Request) {
  const guard = await guardApi(["admin"]);
  if (!guard.ok) return guard.response;

  if (!isDatabaseConfigured()) {
    return NextResponse.json(
      { error: "El uso de ConfIA requiere la base de datos." },
      { status: 503, headers: { "Cache-Control": "no-store" } }
    );
  }

  try {
    const now = new Date();
    const today = calendarDay(now);
    const hashes = demoDocumentHashes();
    const filterOptions = await loadUsageFilterOptions(hashes);
    const params = req ? new URL(req.url).searchParams : new URLSearchParams();
    const filters = parseUsageFilters(params, filterOptions);
    const input = await loadUsageInputFromDatabase(hashes, today, filters);
    const activityDays = Math.min(filters.days ?? ACTIVITY_DAYS, ACTIVITY_DAYS);
    const payload = UsageResponseSchema.parse({
      ...buildUsageResponse(input, today, now, activityDays),
      filterOptions,
      filtered: Boolean(filters.entityId || filters.scenarioId || filters.days),
    });
    return NextResponse.json(payload, { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    console.error("[/api/uso] Error leyendo el uso de ConfIA:", err);
    return NextResponse.json(
      { error: "No fue posible leer el uso de ConfIA." },
      { status: 500, headers: { "Cache-Control": "no-store" } }
    );
  }
}
