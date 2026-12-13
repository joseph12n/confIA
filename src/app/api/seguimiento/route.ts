import { NextResponse } from "next/server";
import { guardApi } from "@/lib/auth/require";
import { isDatabaseConfigured } from "@/lib/db";
import { loadSeguimientoInputFromDatabase } from "@/lib/repository";
import {
  buildSeguimientoResponse,
  SeguimientoResponseSchema,
  type SeguimientoResponse,
} from "@/lib/seguimiento";

export const dynamic = "force-dynamic";

/**
 * Seguimiento real 2026 del programa (Power BI, seudonimizado). Solo agregados,
 * con supresión de entidades y cohortes pequeñas. Dueño: Juan Felipe.
 *
 * Sin base o sin la tabla cargada responde `available: false` (200), para que
 * /impacto oculte la sección sin romper el resto del tablero.
 */
async function loadSeguimiento(): Promise<SeguimientoResponse> {
  if (!isDatabaseConfigured()) {
    return { available: false, reason: "Sin base de datos configurada." };
  }
  const input = await loadSeguimientoInputFromDatabase();
  if (!input) {
    return { available: false, reason: "El seguimiento 2026 aún no está cargado en la base." };
  }
  return buildSeguimientoResponse(input);
}

export async function GET() {
  const guard = await guardApi(["admin"]);
  if (!guard.ok) return guard.response;

  try {
    const payload = SeguimientoResponseSchema.parse(await loadSeguimiento());
    return NextResponse.json(payload, { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    console.error("[/api/seguimiento] Error leyendo el seguimiento 2026:", err);
    return NextResponse.json(
      { error: "No fue posible leer el seguimiento real 2026." },
      { status: 500 }
    );
  }
}
