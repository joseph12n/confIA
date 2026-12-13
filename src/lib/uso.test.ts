/**
 * Pruebas del uso de ConfIA: serie diaria, tasas y supresión con pocos servidores.
 * Ejecutar: npx tsx --test src/lib/uso.test.ts
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  ACTIVITY_DAYS,
  buildActivitySeries,
  buildUsageResponse,
  MIN_SERVERS_FOR_METRICS,
  parseUsageFilters,
  TOP_SCENARIOS,
  UsageResponseSchema,
  type UsageInput,
} from "@/lib/uso";

const TODAY = "2026-12-13";

const INPUT: UsageInput = {
  totals: {
    practices: 24,
    servers: 10,
    active7d: 6,
    returning: 4,
    habitual: 2,
    firstAt: "2026-11-20T15:00:00.000Z",
    lastAt: "2026-12-13T15:00:00.000Z",
    avgEmpathy: 8.66,
    avgClarity: 8.3,
    avgDeescalation: 8.7,
    avgResolution: 7.44,
    alerts: 4,
  },
  days: [
    { day: "2026-12-13", practices: 5, servers: 4 },
    { day: "2026-12-01", practices: 3, servers: 2 },
  ],
  entities: [
    { entity: "Red CADE", practices: 20, servers: 8, avgScore: 8.4 },
    { entity: "Hábitat", practices: 4, servers: 2, avgScore: 6.1 },
  ],
  scenarios: Array.from({ length: 7 }, (_, i) => ({
    title: `Escenario ${i + 1}`,
    practices: 10 - i,
    servers: i === 0 ? 6 : 2,
    avgScore: 8,
  })),
};

describe("buildActivitySeries", () => {
  it("devuelve una serie continua que termina hoy, con ceros en días sin práctica", () => {
    const series = buildActivitySeries(INPUT.days, TODAY);
    assert.equal(series.length, ACTIVITY_DAYS);
    assert.equal(series.at(-1)?.day, TODAY);
    assert.equal(series.at(-1)?.practices, 5);
    assert.equal(series.find((d) => d.day === "2026-12-01")?.practices, 3);
    assert.equal(series.find((d) => d.day === "2026-12-02")?.practices, 0);
  });
});

describe("buildUsageResponse", () => {
  const res = buildUsageResponse(INPUT, TODAY, new Date("2026-12-13T16:00:00Z"));

  it("cumple el contrato Zod", () => {
    assert.doesNotThrow(() => UsageResponseSchema.parse(res));
  });

  it("calcula adopción, recurrencia y alertas", () => {
    assert.equal(res.showMetrics, true);
    assert.equal(res.kpis.practicesPerServer, 2.4);
    assert.equal(res.kpis.returningRatePercent, 40);
    assert.equal(res.kpis.habitualRatePercent, 20);
    assert.equal(res.kpis.alertRatePercent, 16.7);
    assert.equal(res.kpis.averageScore, 8.3);
  });

  it("ordena las competencias con su promedio en escala 1–10", () => {
    assert.deepEqual(
      res.competencies.map((c) => [c.key, c.average]),
      [["empathy", 8.7], ["clarity", 8.3], ["deescalation", 8.7], ["resolution", 7.4]]
    );
  });

  it(`oculta el promedio de filas con menos de ${MIN_SERVERS_FOR_METRICS} servidores`, () => {
    assert.equal(res.entities.find((e) => e.entity === "Hábitat")?.averageScore, null);
    assert.equal(res.entities.find((e) => e.entity === "Red CADE")?.averageScore, 8.4);
    assert.equal(res.scenarios[0].averageScore, 8);
    assert.equal(res.scenarios[1].averageScore, null);
  });

  it(`limita los escenarios a ${TOP_SCENARIOS}`, () => {
    assert.equal(res.scenarios.length, TOP_SCENARIOS);
    assert.equal(res.scenarios[0].title, "Escenario 1");
  });

  it("con pocos servidores solo deja conteos", () => {
    const few = buildUsageResponse({ ...INPUT, totals: { ...INPUT.totals, servers: 3 } }, TODAY);
    assert.equal(few.showMetrics, false);
    assert.equal(few.kpis.averageScore, null);
    assert.equal(few.kpis.returningRatePercent, 0);
    assert.deepEqual(few.competencies, []);
  });

  it("sin prácticas no divide por cero", () => {
    const empty = buildUsageResponse(
      {
        totals: { ...INPUT.totals, practices: 0, servers: 0, alerts: 0, avgEmpathy: null, avgClarity: null, avgDeescalation: null, avgResolution: null },
        days: [],
        entities: [],
        scenarios: [],
      },
      TODAY
    );
    assert.equal(empty.kpis.practicesPerServer, 0);
    assert.equal(empty.activity.length, ACTIVITY_DAYS);
  });
});

describe("parseUsageFilters", () => {
  const options = {
    entities: [{ value: "11111111-1111-4111-8111-111111111111", label: "Red CADE" }],
    scenarios: [{ value: "22222222-2222-4222-8222-222222222222", label: "Persona mayor" }],
  };

  it("acepta entidad, escenario y periodo ofrecidos", () => {
    const params = new URLSearchParams({
      entidad: "11111111-1111-4111-8111-111111111111",
      escenario: "22222222-2222-4222-8222-222222222222",
      dias: "7",
    });
    assert.deepEqual(parseUsageFilters(params, options), {
      entityId: "11111111-1111-4111-8111-111111111111",
      scenarioId: "22222222-2222-4222-8222-222222222222",
      days: 7,
    });
  });

  it("descarta ids no ofrecidos, periodos no válidos e inyección", () => {
    const params = new URLSearchParams({ entidad: "x' OR 1=1 --", escenario: "otro", dias: "365" });
    assert.deepEqual(parseUsageFilters(params, options), {});
  });

  it("la serie de actividad sigue el periodo", () => {
    const res = buildUsageResponse(INPUT, TODAY, new Date(), 7);
    assert.equal(res.activity.length, 7);
    assert.equal(res.activity.at(-1)?.day, TODAY);
  });
});
