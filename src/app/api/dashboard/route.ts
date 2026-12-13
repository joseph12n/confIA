import { NextResponse } from "next/server";
import { getAuthConfig } from "@/lib/auth/config";
import { DEMO_ACCOUNTS } from "@/lib/auth/demo-accounts";
import { hashDocument } from "@/lib/auth/password";
import { guardApi } from "@/lib/auth/require";
import {
  WEEK_LABELS,
  buildDashboardResponse,
  filterDashboardInput,
  type DashboardQueryFilters,
} from "@/lib/dashboard";
import { isDatabaseConfigured } from "@/lib/db";
import { getMockDashboardResponse } from "@/lib/mocks";
import { loadDashboardInputFromDatabase } from "@/lib/repository";
import {
  DashboardResponseSchema,
  type DashboardResponse,
  type EvaluationEngine,
} from "@/lib/schemas";

export const dynamic = "force-dynamic";

/** `?scope=real`: solo prácticas reales (sin semilla, cohorte sintética ni cuentas demo). */
function isRealScope(req?: Request): boolean {
  if (!req) return false;
  return new URL(req.url).searchParams.get("scope") === "real";
}

function demoDocumentHashes(): string[] {
  const config = getAuthConfig();
  if (!config) return [];
  return DEMO_ACCOUNTS.map((account) => hashDocument(account.document, config.pepper));
}

function parseFilters(req?: Request): DashboardQueryFilters {
  if (!req) return {};
  const url = new URL(req.url);
  const entityId = url.searchParams.get("entityId")?.trim();
  const weekParam = url.searchParams.get("week")?.trim();
  const engineParam = url.searchParams.get("engine")?.trim();

  const week = WEEK_LABELS.includes(weekParam as (typeof WEEK_LABELS)[number])
    ? weekParam
    : undefined;
  const engine: EvaluationEngine | undefined =
    engineParam === "gemini" || engineParam === "mock" ? engineParam : undefined;

  return {
    entityId: entityId && entityId !== "all" ? entityId : undefined,
    week,
    engine,
  };
}

/**
 * PostgreSQL si `DATABASE_URL` está configurada; si no, o si la consulta falla,
 * el store en memoria. El campo `source` de la respuesta dice cuál se usó.
 */
async function loadDashboard(
  filters: DashboardQueryFilters,
  realOnly: boolean
): Promise<DashboardResponse> {
  if (!isDatabaseConfigured()) return getMockDashboardResponse();

  try {
    const raw = await loadDashboardInputFromDatabase(
      new Date(),
      realOnly ? { realOnly, demoDocumentHashes: demoDocumentHashes() } : {}
    );
    return buildDashboardResponse(filterDashboardInput(raw, filters));
  } catch (err) {
    console.error("[/api/dashboard] Error leyendo PostgreSQL; se usan datos mock:", err);
    return getMockDashboardResponse();
  }
}

export function GET(): Promise<NextResponse>;
export function GET(req: Request): Promise<NextResponse>;
export async function GET(req?: Request) {
  const guard = await guardApi(["admin"]);
  if (!guard.ok) return guard.response;

  try {
    const filters = parseFilters(req);
    const payload = DashboardResponseSchema.parse(await loadDashboard(filters, isRealScope(req)));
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
