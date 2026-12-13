/**
 * Pruebas del seguimiento real 2026: cálculo de tasas y supresión de celdas pequeñas.
 * Ejecutar: npx tsx --test src/lib/seguimiento.test.ts
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  hasActiveFilters,
  parseSeguimientoFilters,
  buildEntityRanking,
  buildEntityRows,
  buildFunnel,
  buildSeguimientoResponse,
  MIN_PEOPLE_PER_ENTITY,
  SeguimientoResponseSchema,
  type SeguimientoInput,
} from "@/lib/seguimiento";

const INPUT: SeguimientoInput = {
  totals: {
    attendances: 40,
    people: 20,
    sessions: 6,
    entities: 3,
    firstDate: "2026-03-04",
    lastDate: "2026-04-30",
    avgSatisfaction: 4.734,
    avgQuizPercent: 0.8567,
  },
  sessionsPerPerson: [
    { sessions: 1, people: 11 },
    { sessions: 2, people: 3 },
    { sessions: 3, people: 4 },
    { sessions: 7, people: 2 },
  ],
  monthly: [
    { month: 4, attendances: 15, people: 10, newPeople: 6, sessions: 3 },
    { month: 3, attendances: 25, people: 14, newPeople: 14, sessions: 3 },
  ],
  cohorts: [
    { month: 3, newPeople: 14, returned: 7, certified: 5 },
    { month: 4, newPeople: 6, returned: 2, certified: 1 },
    { month: 5, newPeople: 2, returned: 1, certified: 0 },
  ],
  firstModality: [
    { modality: "Virtual sincrónica", people: 12, returned: 6 },
    { modality: "Virtual asincrónica", people: 6, returned: 1 },
    { modality: "Presencial", people: 2, returned: 1 },
  ],
  satisfaction: { answered: 40, high: 39 },
  entities: [
    { entity: "Entidad A", people: 12, certified: 3, attendances: 25 },
    { entity: "Entidad B", people: 6, certified: 3, attendances: 12 },
    { entity: "Entidad C", people: 2, certified: 0, attendances: 3 },
  ],
};

describe("buildFunnel", () => {
  it("agrupa 3 o más sesiones en threePlus", () => {
    assert.deepEqual(buildFunnel(INPUT.sessionsPerPerson), { one: 11, two: 3, threePlus: 6 });
  });
});

describe("buildEntityRows", () => {
  it(`oculta entidades con menos de ${MIN_PEOPLE_PER_ENTITY} personas y las cuenta`, () => {
    const result = buildEntityRows(INPUT.entities);
    assert.deepEqual(
      result.rows.map((r) => r.entity),
      ["Entidad A", "Entidad B"]
    );
    assert.equal(result.suppressed, 1);
    assert.equal(result.notShown, 0);
    assert.ok(!JSON.stringify(result).includes("Entidad C"));
  });

  it("calcula la tasa de certificación por entidad", () => {
    const [a, b] = buildEntityRows(INPUT.entities).rows;
    assert.equal(a.certifiedRatePercent, 25);
    assert.equal(b.certifiedRatePercent, 50);
  });

  it("recorta a maxRows y cuenta las que no caben", () => {
    const result = buildEntityRows(INPUT.entities, 1);
    assert.equal(result.rows.length, 1);
    assert.equal(result.notShown, 1);
  });
});

describe("buildSeguimientoResponse", () => {
  const res = buildSeguimientoResponse(INPUT, new Date("2026-12-13T12:00:00Z"));

  it("cumple el contrato Zod", () => {
    assert.doesNotThrow(() => SeguimientoResponseSchema.parse(res));
  });

  it("calcula KPIs de certificación y permanencia", () => {
    assert.equal(res.kpis.certifiedRatePercent, 30);
    assert.equal(res.kpis.singleSessionRatePercent, 55);
    assert.equal(res.kpis.avgSessionsPerPerson, 2);
    assert.equal(res.kpis.avgSatisfaction, 4.73);
    assert.equal(res.kpis.avgQuizPercent, 85.7);
  });

  it("ordena los meses y los nombra en español", () => {
    assert.deepEqual(res.monthly.map((m) => m.month), ["Marzo", "Abril"]);
  });

  it("suprime cohortes pequeñas", () => {
    assert.deepEqual(res.cohorts.map((c) => c.month), ["Marzo", "Abril"]);
    assert.equal(res.cohorts[0].returnRatePercent, 50);
  });

  it("no expone identificadores de personas", () => {
    assert.ok(!/persona_id|personaId/.test(JSON.stringify(res)));
  });

  it("sin personas no divide por cero", () => {
    const empty = buildSeguimientoResponse({
      ...INPUT,
      totals: { ...INPUT.totals, attendances: 0, people: 0, avgSatisfaction: null, avgQuizPercent: null },
      sessionsPerPerson: [],
    });
    assert.equal(empty.kpis.certifiedRatePercent, 0);
    assert.equal(empty.kpis.avgSessionsPerPerson, 0);
    assert.equal(empty.kpis.avgSatisfaction, null);
  });
});

describe("buildEntityRanking", () => {
  const rows = [
    { entity: "Alta", people: 100, certified: 90, attendances: 300 },
    { entity: "Media", people: 60, certified: 30, attendances: 120 },
    { entity: "Baja", people: 50, certified: 1, attendances: 60 },
    { entity: "Pequeña", people: 10, certified: 10, attendances: 30 },
    { entity: "Otra (privada/nacional)", people: 300, certified: 3, attendances: 400 },
  ];

  it("excluye entidades pequeñas y la categoría «Otra»", () => {
    const ranking = buildEntityRanking(rows, 6);
    assert.equal(ranking.eligible, 3);
    const names = [...ranking.top, ...ranking.bottom].map((r) => r.entity);
    assert.ok(!names.includes("Pequeña"));
    assert.ok(!names.includes("Otra (privada/nacional)"));
  });

  it("no repite entidades entre los dos extremos", () => {
    const ranking = buildEntityRanking(rows, 6);
    assert.deepEqual(ranking.top.map((r) => r.entity), ["Alta", "Media"]);
    assert.deepEqual(ranking.bottom.map((r) => r.entity), ["Baja"]);
  });
});

describe("oportunidad y hallazgos", () => {
  const res = buildSeguimientoResponse(INPUT);

  it("calcula las personas a una sesión y el aumento posible de certificados", () => {
    assert.equal(res.opportunity.oneSessionAway, 3);
    assert.equal(res.opportunity.upliftPercent, 50);
  });

  it("calcula el retorno por modalidad inicial y omite grupos pequeños", () => {
    assert.deepEqual(
      res.findings.modalityReturn.map((r) => [r.modality, r.returnRatePercent]),
      [["Virtual sincrónica", 50], ["Virtual asincrónica", 16.7]]
    );
  });

  it("calcula la proporción de satisfacción en 4–5", () => {
    assert.equal(res.findings.satisfactionHighPercent, 97.5);
  });

  it("sin datos de satisfacción devuelve null", () => {
    const sinEncuesta = buildSeguimientoResponse({ ...INPUT, satisfaction: undefined });
    assert.equal(sinEncuesta.findings.satisfactionHighPercent, null);
  });
});

describe("parseSeguimientoFilters", () => {
  const options = {
    entities: ["Secretaría General", "Red CADE"],
    months: [3, 4, 5],
    modalities: ["Presencial", "Virtual sincrónica"],
  };

  it("acepta valores que están entre las opciones", () => {
    const params = new URLSearchParams({ entidad: "Red CADE", mes: "4", modalidad: "Presencial" });
    assert.deepEqual(parseSeguimientoFilters(params, options), {
      entity: "Red CADE",
      month: 4,
      modality: "Presencial",
    });
  });

  it("descarta entidades no ofrecidas (p. ej. pequeñas), meses inválidos e inyección", () => {
    const params = new URLSearchParams({
      entidad: "Entidad con 2 personas",
      mes: "13",
      modalidad: "x' OR 1=1 --",
    });
    const filters = parseSeguimientoFilters(params, options);
    assert.deepEqual(filters, {});
    assert.equal(hasActiveFilters(filters), false);
  });

  it("sin parámetros no filtra", () => {
    assert.deepEqual(parseSeguimientoFilters(new URLSearchParams(), options), {});
  });
});
