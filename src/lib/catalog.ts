import { isDatabaseConfigured, query } from "@/lib/db";
import {
  createMockScenario,
  getMockEntitiesResponse,
  getMockStore,
} from "@/lib/mocks";
import { findPracticeContextInDatabase } from "@/lib/repository";
import type {
  CreateScenarioRequest,
  CreateScenarioResponse,
  EntitiesResponse,
  Entity,
  Scenario,
} from "@/lib/schemas";

/**
 * Catálogo de entidades y escenarios con PostgreSQL como fuente principal y
 * el store en memoria como fallback (demo sin DATABASE_URL o error transitorio).
 *
 * Ley 1581 de 2012: aquí no entra ni sale PII; `server_name` es un alias demo.
 */

interface EntityRow {
  id: string;
  slug: string;
  name: string;
  description: string;
  created_at: Date | string;
}

interface ScenarioRow {
  id: string;
  entity_id: string;
  title: string;
  tramite_context: string;
  citizen_persona: string;
  initial_message: string;
  protocol_points_json: string[];
  source_url: string | null;
  created_at: Date | string;
}

function toIso(value: Date | string): string {
  return value instanceof Date ? value.toISOString() : new Date(value).toISOString();
}

function mapEntity(row: EntityRow): Entity {
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    description: row.description,
    createdAt: toIso(row.created_at),
  };
}

function mapScenario(row: ScenarioRow): Scenario {
  return {
    id: row.id,
    entityId: row.entity_id,
    title: row.title,
    tramiteContext: row.tramite_context,
    citizenPersona: row.citizen_persona,
    initialMessage: row.initial_message,
    protocolPoints: row.protocol_points_json,
    sourceUrl: row.source_url,
    createdAt: toIso(row.created_at),
  };
}

function logCatalogFallback(operation: string, error: unknown): void {
  console.error(`[catalog] ${operation} falló; se usa el store en memoria.`, error);
}

/**
 * Lista entidades y escenarios. Si la base está vacía (esquema sin seed),
 * cae al catálogo mock para que la demo no quede sin escenarios.
 */
export async function listEntitiesAndScenarios(): Promise<EntitiesResponse> {
  if (!isDatabaseConfigured()) {
    return getMockEntitiesResponse();
  }

  try {
    const [entityRows, scenarioRows] = await Promise.all([
      query<EntityRow>(
        `SELECT id, slug, name, description, created_at
           FROM entities
          ORDER BY created_at, name`
      ),
      query<ScenarioRow>(
        `SELECT id, entity_id, title, tramite_context, citizen_persona,
                initial_message, protocol_points_json, source_url, created_at
           FROM scenarios
          ORDER BY created_at, title`
      ),
    ]);

    if (entityRows.length === 0) {
      return getMockEntitiesResponse();
    }

    return {
      entities: entityRows.map(mapEntity),
      scenarios: scenarioRows.map(mapScenario),
      source: "database",
    };
  } catch (error) {
    logCatalogFallback("listEntitiesAndScenarios", error);
    return getMockEntitiesResponse();
  }
}

/**
 * Busca una entidad por id. Útil para generar escenarios sin cargar todo el catálogo.
 */
export async function findEntityById(entityId: string): Promise<Entity | null> {
  if (isDatabaseConfigured()) {
    try {
      const rows = await query<EntityRow>(
        `SELECT id, slug, name, description, created_at
           FROM entities
          WHERE id = $1`,
        [entityId]
      );
      const row = rows[0];
      if (row) return mapEntity(row);
    } catch (error) {
      logCatalogFallback("findEntityById", error);
    }
  }

  return getMockStore().entities.find((entity) => entity.id === entityId) ?? null;
}

export interface PracticeContext {
  entity: Entity;
  scenario: Scenario;
  /** Dónde vive el escenario; `/api/evaluate` guarda la sesión en el mismo lugar. */
  source: "database" | "mock";
}

/**
 * Resuelve entidad + escenario validando que el escenario pertenezca a la entidad.
 * Primero PostgreSQL; si no está o falla, el store en memoria. Lo usan `/api/chat`
 * y `/api/evaluate` (única implementación).
 */
export async function resolvePracticeContext(
  entityId: string,
  scenarioId: string
): Promise<PracticeContext | null> {
  if (isDatabaseConfigured()) {
    try {
      const fromDatabase = await findPracticeContextInDatabase(scenarioId);
      if (fromDatabase) {
        return fromDatabase.scenario.entityId === entityId
          ? { ...fromDatabase, source: "database" }
          : null;
      }
    } catch (error) {
      logCatalogFallback("resolvePracticeContext", error);
    }
  }

  const store = getMockStore();
  const scenario = store.scenarios.find((item) => item.id === scenarioId);
  if (!scenario || scenario.entityId !== entityId) return null;
  const entity = store.entities.find((item) => item.id === scenario.entityId);
  return entity ? { entity, scenario, source: "mock" } : null;
}

/**
 * Crea un escenario en PostgreSQL. Devuelve null si la entidad no existe en la
 * base; cae al store en memoria si la base no está configurada o falla.
 */
export async function createScenario(
  input: CreateScenarioRequest
): Promise<CreateScenarioResponse | null> {
  if (!isDatabaseConfigured()) {
    return createMockScenario(input);
  }

  try {
    const entities = await query<{ id: string }>(
      `SELECT id FROM entities WHERE id = $1`,
      [input.entityId]
    );
    if (entities.length === 0) return null;

    const rows = await query<ScenarioRow>(
      `INSERT INTO scenarios (
         entity_id, title, tramite_context, citizen_persona,
         initial_message, protocol_points_json, source_url
       )
       VALUES ($1, $2, $3, $4, $5, $6::jsonb, $7)
       RETURNING id, entity_id, title, tramite_context, citizen_persona,
                 initial_message, protocol_points_json, source_url, created_at`,
      [
        input.entityId,
        input.title,
        input.tramiteContext,
        input.citizenPersona,
        input.initialMessage,
        JSON.stringify(input.protocolPoints),
        input.sourceUrl ?? null,
      ]
    );

    const row = rows[0];
    if (!row) throw new Error("PostgreSQL no devolvió el escenario insertado.");

    return {
      scenario: mapScenario(row),
      persistedIn: "database",
    };
  } catch (error) {
    logCatalogFallback("createScenario", error);
    return createMockScenario(input);
  }
}
