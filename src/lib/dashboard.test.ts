/**
 * Pruebas unitarias del constructor del tablero (auditoría H6).
 * Ejecutar: npx tsx --test src/lib/dashboard.test.ts
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  buildDashboardResponse,
  filterDashboardInput,
  isSeedSession,
  relativeWeekLabel,
  isPilotReady,
  MIN_PILOT_PARTICIPANTS,
  MIN_PILOT_SESSIONS,
  toWeeklyChartPoints,
  type DashboardInput,
  type DashboardSessionInput,
} from "@/lib/dashboard";
import { DashboardResponseSchema } from "@/lib/schemas";

const NOW = new Date("2026-12-12T12:00:00.000Z");
const DAY = 86_400_000;
const daysAgo = (d: number) => new Date(NOW.getTime() - d * DAY).toISOString();

const ENTITIES = [
  { id: "e1", slug: "red-cade", name: "Red CADE" },
  { id: "e2", slug: "alcaldias", name: "Alcaldías Locales" },
  { id: "e3", slug: "habitat", name: "Hábitat" },
];

function session(overrides: Partial<DashboardSessionInput>): DashboardSessionInput {
  return {
    id: "aaaaaaaa-0000-4000-8000-000000000001",
    entityId: "e1",
    scenarioId: "s1",
    serverName: "Alias demo",
    scores: { empathy: 7.8, clarity: 7.8, deescalation: 7.8, resolution: 7.8 },
    defensiveToneProb: 0.1,
    noClearRouteProb: 0.1,
    evaluationEngine: "mock",
    createdAt: daysAgo(1),
    ...overrides,
  };
}

function input(sessions: DashboardSessionInput[]): DashboardInput {
  return {
    source: "database",
    entities: ENTITIES,
    scenarioTitles: new Map([
      ["s1", "Escenario 1"],
      ["s2", "Escenario 2"],
    ]),
    sessions,
    now: NOW,
  };
}

describe("relativeWeekLabel", () => {
  it("asigna semanas relativas a now", () => {
    assert.equal(relativeWeekLabel(daysAgo(0), NOW), "Semana 4");
    assert.equal(relativeWeekLabel(daysAgo(6.9), NOW), "Semana 4");
    assert.equal(relativeWeekLabel(daysAgo(7), NOW), "Semana 3");
    assert.equal(relativeWeekLabel(daysAgo(14), NOW), "Semana 2");
    assert.equal(relativeWeekLabel(daysAgo(27.9), NOW), "Semana 1");
  });

  it("devuelve null desde los 28 días", () => {
    assert.equal(relativeWeekLabel(daysAgo(28), NOW), null);
    assert.equal(relativeWeekLabel(daysAgo(90), NOW), null);
  });

  it("cuenta como hoy una fecha levemente futura (desfase de reloj)", () => {
    assert.equal(relativeWeekLabel(new Date(NOW.getTime() + 5_000).toISOString(), NOW), "Semana 4");
  });

  it("devuelve null con fechas inválidas en lugar de undefined", () => {
    assert.equal(relativeWeekLabel("no-es-fecha", NOW), null);
    assert.equal(relativeWeekLabel(daysAgo(1), new Date("inválida")), null);
  });
});

describe("isSeedSession", () => {
  it("reconoce los ids deterministas de las sesiones semilla", () => {
    assert.equal(isSeedSession("33333333-3333-4333-8333-333333333301"), true);
    assert.equal(isSeedSession("a79262f9-520d-4a9a-b8b9-01d382adbb62"), false);
  });
});

describe("buildDashboardResponse", () => {
  it("sin sesiones: 4 semanas en cero, sin última práctica y brecha neutra", () => {
    const r = buildDashboardResponse(input([]));
    DashboardResponseSchema.parse(r);
    assert.equal(r.weeklyEvolution.length, 4);
    assert.ok(r.weeklyEvolution.every((w) => w.sessions === 0 && w.average === 0));
    assert.equal(r.latestPractice, null);
    assert.deepEqual(r.kpis, {
      totalSessions: 0,
      overallAverage: 0,
      activeEntities: 3,
      alertRatePercent: 0,
      demoSessions: 0,
      participants: 0,
      repeatRatePercent: 0,
      sessionsDistribution: { one: 0, two: 0, threePlus: 0 },
    });
    assert.equal(r.priorityGap.averageScore, 0);
    assert.equal(r.priorityGap.entityName, "Sin sesiones registradas");
  });

  it("mide hábito por participant_key: distintos, repetidores y distribución (#34)", () => {
    const sessions = [
      session({ participantKey: "p1", createdAt: daysAgo(20) }),
      session({ participantKey: "p1", createdAt: daysAgo(12) }),
      session({ participantKey: "p1", createdAt: daysAgo(3) }),
      session({ participantKey: "p2", createdAt: daysAgo(10) }),
      session({ participantKey: "p3", createdAt: daysAgo(1) }),
      // Sin cookie (sesión previa o cliente que no la envía): no inventa participante.
      session({ participantKey: null, createdAt: daysAgo(2) }),
    ];
    const r = buildDashboardResponse(input(sessions));
    DashboardResponseSchema.parse(r);

    assert.equal(r.kpis.participants, 3);
    assert.deepEqual(r.kpis.sessionsDistribution, { one: 2, two: 0, threePlus: 1 });
    assert.equal(r.kpis.repeatRatePercent, 33); // 1 de 3 llega a certificación
  });

  it("agrega por semana, entidad y KPIs, y respeta el contrato Zod", () => {
    const sessions = [
      session({ id: "33333333-3333-4333-8333-333333333301", createdAt: daysAgo(20) }),
      session({
        id: "bbbbbbbb-0000-4000-8000-000000000002",
        entityId: "e2",
        scenarioId: "s2",
        serverName: "Última",
        scores: { empathy: 5.5, clarity: 5.5, deescalation: 3.3, resolution: 3.3 },
        defensiveToneProb: 0.7,
        createdAt: daysAgo(0.5),
        evaluationEngine: "gemini",
      }),
      // Más de 28 días: cuenta en KPIs, pero no en la serie semanal.
      session({ id: "cccccccc-0000-4000-8000-000000000003", createdAt: daysAgo(40) }),
    ];
    const r = buildDashboardResponse(input(sessions));
    DashboardResponseSchema.parse(r);

    assert.equal(r.kpis.totalSessions, 3);
    assert.equal(r.kpis.demoSessions, 1);
    assert.equal(r.kpis.alertRatePercent, 33);
    assert.equal(r.weeklyEvolution.reduce((n, w) => n + w.sessions, 0), 2);
    assert.equal(r.weeklyEvolution[1].sessions, 1); // Semana 2 (20 días)
    assert.equal(r.weeklyEvolution[3].sessions, 1); // Semana 4 (medio día)

    assert.equal(r.latestPractice?.serverName, "Última");
    assert.equal(r.latestPractice?.scenarioTitle, "Escenario 2");
    assert.equal(r.latestPractice?.evaluationEngine, "gemini");
    assert.equal(r.latestPractice?.hasActiveAlert, true);

    const habitat = r.entityComparison.find((e) => e.entityId === "e3");
    assert.equal(habitat?.sessions, 0);
    assert.equal(habitat?.average, 0);

    // La brecha ignora entidades sin sesiones y elige la competencia más baja.
    assert.equal(r.priorityGap.entityName, "Alcaldías Locales");
    assert.equal(r.priorityGap.averageScore, 3.3);
    assert.equal(r.priorityGap.competency, "deescalation");
  });
});

describe("toWeeklyChartPoints", () => {
  it("convierte en null los puntajes de las semanas sin prácticas", () => {
    const points = toWeeklyChartPoints([
      { week: "Semana 1", sessions: 0, empathy: 0, clarity: 0, deescalation: 0, resolution: 0, average: 0 },
      { week: "Semana 2", sessions: 3, empathy: 7.5, clarity: 6, deescalation: 8, resolution: 5.5, average: 6.8 },
    ]);
    assert.deepEqual(points[0], {
      week: "Semana 1",
      sessions: 0,
      empathy: null,
      clarity: null,
      deescalation: null,
      resolution: null,
      average: null,
    });
    // Una semana con prácticas no cambia, aunque algún puntaje sea bajo.
    assert.equal(points[1].empathy, 7.5);
    assert.equal(points[1].resolution, 5.5);
  });

  it("deja en null las semanas vacías del tablero real", () => {
    const sessions = [session({ id: "dddddddd-0000-4000-8000-000000000001", createdAt: daysAgo(1) })];
    const points = toWeeklyChartPoints(buildDashboardResponse(input(sessions)).weeklyEvolution);
    assert.deepEqual(
      points.map((p) => p.average === null),
      [true, true, true, false] // solo la Semana 4 tiene una práctica
    );
  });
});

describe("filterDashboardInput", () => {
  it("filtra por entidad, semana y motor preservando entidades completas", () => {
    const sessions = [
      session({ id: "s1", entityId: "e1", evaluationEngine: "gemini", createdAt: daysAgo(1) }),
      session({ id: "s2", entityId: "e2", evaluationEngine: "mock", createdAt: daysAgo(10) }),
    ];
    const base = input(sessions);
    const byEntity = filterDashboardInput(base, { entityId: "e1" });
    assert.equal(byEntity.sessions.length, 1);
    assert.equal(byEntity.sessions[0].id, "s1");
    assert.equal(byEntity.entities.length, 3);

    const byWeek = filterDashboardInput(base, { week: "Semana 3" });
    assert.equal(byWeek.sessions.length, 1);
    assert.equal(byWeek.sessions[0].id, "s2");

    const byEngine = filterDashboardInput(base, { engine: "gemini" });
    assert.equal(byEngine.sessions.length, 1);
    assert.equal(byEngine.sessions[0].id, "s1");
  });
});

describe("isPilotReady", () => {
  it("oculta el piloto con poco uso real", () => {
    assert.equal(isPilotReady({ totalSessions: MIN_PILOT_SESSIONS - 1, participants: 50 }), false);
    assert.equal(isPilotReady({ totalSessions: 100, participants: MIN_PILOT_PARTICIPANTS - 1 }), false);
  });

  it("lo muestra al alcanzar ambos umbrales", () => {
    assert.equal(
      isPilotReady({ totalSessions: MIN_PILOT_SESSIONS, participants: MIN_PILOT_PARTICIPANTS }),
      true
    );
  });
});
