import { NextResponse } from "next/server";
import { guardApi } from "@/lib/auth/require";
import { isDatabaseConfigured } from "@/lib/db";
import { demoDocumentHashes } from "@/lib/demo-exclusion";
import { calendarDay, loadUsageInputFromDatabase } from "@/lib/repository";
import { buildUsageResponse, UsageResponseSchema } from "@/lib/uso";

export const dynamic = "force-dynamic";

/**
 * Uso de ConfIA: prácticas reales (sin semilla, cohorte sintética ni cuentas
 * demo), solo agregados. Admin. Dueño: Juan Felipe.
 */
export async function GET() {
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
    const input = await loadUsageInputFromDatabase(demoDocumentHashes(), today);
    const payload = UsageResponseSchema.parse(buildUsageResponse(input, today, now));
    return NextResponse.json(payload, { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    console.error("[/api/uso] Error leyendo el uso de ConfIA:", err);
    return NextResponse.json(
      { error: "No fue posible leer el uso de ConfIA." },
      { status: 500, headers: { "Cache-Control": "no-store" } }
    );
  }
}
