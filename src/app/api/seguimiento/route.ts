import { NextResponse } from "next/server";
import { guardApi } from "@/lib/auth/require";
import { isDatabaseConfigured } from "@/lib/db";
import {
  loadSeguimientoFilterOptions,
  loadSeguimientoInputFromDatabase,
} from "@/lib/repository";
import {
  buildSeguimientoResponse,
  hasActiveFilters,
  MIN_PEOPLE_PER_ENTITY,
  parseSeguimientoFilters,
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
async function loadSeguimiento(params: URLSearchParams): Promise<SeguimientoResponse> {
  if (!isDatabaseConfigured()) {
    return { available: false, reason: "Sin base de datos configurada." };
  }
  const filterOptions = await loadSeguimientoFilterOptions();
  if (!filterOptions) {
    return { available: false, reason: "El seguimiento 2026 aún no está cargado en la base." };
  }

  const filters = parseSeguimientoFilters(params, filterOptions);
  const filtered = hasActiveFilters(filters);
  const input = await loadSeguimientoInputFromDatabase(filters);
  if (!input) {
    return { available: false, reason: "Sin datos para estos filtros.", filterOptions };
  }
  // Ley 1581: un grupo filtrado de menos de 5 personas no se describe.
  if (filtered && input.totals.people < MIN_PEOPLE_PER_ENTITY) {
    return {
      available: false,
      reason: `Menos de ${MIN_PEOPLE_PER_ENTITY} servidores con estos filtros.`,
      filterOptions,
    };
  }
  return { ...buildSeguimientoResponse(input), filterOptions, filtered };
}

export function GET(): Promise<NextResponse>;
export function GET(req: Request): Promise<NextResponse>;
export async function GET(req?: Request) {
  const guard = await guardApi(["admin"]);
  if (!guard.ok) return guard.response;

  try {
    const params = req ? new URL(req.url).searchParams : new URLSearchParams();
    const payload = SeguimientoResponseSchema.parse(await loadSeguimiento(params));
    return NextResponse.json(payload, { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    console.error("[/api/seguimiento] Error leyendo el seguimiento 2026:", err);
    return NextResponse.json(
      { error: "No fue posible leer el seguimiento real 2026." },
      { status: 500 }
    );
  }
}
