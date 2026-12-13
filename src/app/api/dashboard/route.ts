import { NextResponse } from "next/server";
import { guardApi } from "@/lib/auth/require";
import { buildDashboardResponse } from "@/lib/dashboard";
import { isDatabaseConfigured } from "@/lib/db";
import { getMockDashboardResponse } from "@/lib/mocks";
import { loadDashboardInputFromDatabase } from "@/lib/repository";
import { DashboardResponseSchema, type DashboardResponse } from "@/lib/schemas";

export const dynamic = "force-dynamic";

/**
 * PostgreSQL si `DATABASE_URL` está configurada; si no, o si la consulta falla,
 * el store en memoria. El campo `source` de la respuesta dice cuál se usó.
 */
async function loadDashboard(): Promise<DashboardResponse> {
  if (!isDatabaseConfigured()) return getMockDashboardResponse();

  try {
    return buildDashboardResponse(await loadDashboardInputFromDatabase());
  } catch (err) {
    console.error("[/api/dashboard] Error leyendo PostgreSQL; se usan datos mock:", err);
    return getMockDashboardResponse();
  }
}

export async function GET() {
  const guard = await guardApi(["admin"]);
  if (!guard.ok) return guard.response;

  try {
    const payload = DashboardResponseSchema.parse(await loadDashboard());
    return NextResponse.json(payload, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (err) {
    console.error("[/api/dashboard] Error inesperado:", err);
    return NextResponse.json(
      { error: "No fue posible construir el tablero de impacto." },
      { status: 500 }
    );
  }
}
