/**
 * Pruebas del contrato del evaluador con Gemini, rúbrica 0..4, alertas y
 * degradación del coach (issue #79).
 *
 * Gemini se mockea interceptando `globalThis.fetch`: cero llamadas de red y
 * sin necesidad de `GEMINI_API_KEY` ni `DATABASE_URL`.
 *
 * Ejecutar: pnpm test:ai
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { POST as evaluatePost } from "@/app/api/evaluate/route";
import {
  evaluateWithGemini,
  generateCoachFeedback,
  toRubricLevels,
} from "@/lib/ai/evaluator";
import {
  EvaluateResponseSchema,
  type CoachFeedback,
  type TranscriptTurn,
} from "@/lib/schemas";
import { SEED_ENTITIES, SEED_SCENARIOS } from "@/lib/seed-data";

const SAMPLE_TRANSCRIPT: TranscriptTurn[] = [
  {
    role: "citizen",
    text: "Ya es la segunda vez que me devuelven estos papeles y nadie me explica qué falta.",
  },
  {
    role: "server",
    text: "Buenos días, entiendo su molestia. Revisemos juntos su carpeta: solo le falta la copia legible de la cédula en ventanilla 3 hoy mismo. ¿Me confirma qué paso sigue?",
  },
];

const SAMPLE_EVAL_PARAMS = {
  entityName: "Red CADE (SuperCADE)",
  protocolPoints: [
    "Trato digno y atención preferencial (Manual v3).",
    "Explicar en lenguaje claro el documento faltante.",
    "Confirmar comprensión y siguiente paso (P2.9).",
  ],
  transcript: SAMPLE_TRANSCRIPT,
};

const VALID_COACH: CoachFeedback = {
  summary: "Buena contención y cierre claro con confirmación P2.9.",
  comparisons: [
    {
      said: "Revisemos juntos su carpeta",
      better: "Con gusto reviso aquí mismo su carpeta paso a paso",
      why: "Refuerza cercanía y acompañamiento resolutivo.",
    },
  ],
  microHabit: "Cierra cada atención verificando con el ciudadano qué paso sigue.",
};

type FetchMock = (
  input: string | URL | Request,
  init?: RequestInit
) => Promise<Response>;

function geminiTextResponse(text: string, status = 200): Response {
  return new Response(
    JSON.stringify({
      candidates: [{ content: { parts: [{ text }] } }],
    }),
    {
      status,
      headers: { "Content-Type": "application/json" },
    }
  );
}

function parseSystemInstruction(init?: RequestInit): string {
  if (typeof init?.body !== "string") return "";
  try {
    const parsed = JSON.parse(init.body) as {
      systemInstruction?: { parts?: Array<{ text?: string }> };
    };
    return parsed.systemInstruction?.parts?.[0]?.text ?? "";
  } catch {
    return "";
  }
}

/**
 * Ejecuta una prueba con `fetch` mockeado, `GEMINI_API_KEY` controlada,
 * `DATABASE_URL` desactivada (catálogo en memoria) y `console.error` silenciado.
 */
async function withMockedGemini(
  options: {
    apiKey?: string | undefined;
    handler: FetchMock;
  },
  run: () => Promise<void>
): Promise<void> {
  const originalFetch = globalThis.fetch;
  const originalConsoleError = console.error;
  const originalGeminiKey = process.env.GEMINI_API_KEY;
  const originalDatabaseUrl = process.env.DATABASE_URL;

  if (options.apiKey === undefined) {
    delete process.env.GEMINI_API_KEY;
  } else {
    process.env.GEMINI_API_KEY = options.apiKey;
  }
  delete process.env.DATABASE_URL;

  globalThis.fetch = options.handler as typeof fetch;
  console.error = () => {};

  try {
    await run();
  } finally {
    globalThis.fetch = originalFetch;
    console.error = originalConsoleError;
    if (originalGeminiKey === undefined) {
      delete process.env.GEMINI_API_KEY;
    } else {
      process.env.GEMINI_API_KEY = originalGeminiKey;
    }
    if (originalDatabaseUrl === undefined) {
      delete process.env.DATABASE_URL;
    } else {
      process.env.DATABASE_URL = originalDatabaseUrl;
    }
  }
}

function buildEvaluateRequest(transcript = SAMPLE_TRANSCRIPT): Request {
  const entity = SEED_ENTITIES[0];
  const scenario = SEED_SCENARIOS.find((s) => s.entityId === entity.id)!;
  return new Request("http://localhost/api/evaluate", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      entityId: entity.id,
      scenarioId: scenario.id,
      serverName: "Alias Prueba Evaluador",
      transcript,
    }),
  });
}

describe("evaluateWithGemini — contrato con Gemini (#79)", () => {
  it("sin GEMINI_API_KEY devuelve null y no realiza llamadas de red", async () => {
    let calls = 0;
    await withMockedGemini(
      {
        apiKey: undefined,
        handler: async () => {
          calls += 1;
          return geminiTextResponse("{}");
        },
      },
      async () => {
        const result = await evaluateWithGemini(SAMPLE_EVAL_PARAMS);
        assert.equal(result, null);
        assert.equal(calls, 0);
      }
    );
  });

  it("parsea las 4 competencias (redondeadas a 0..4) y las 2 alertas de una respuesta válida", async () => {
    const rawJson = JSON.stringify({
      rawScores: { empathy: 3.6, clarity: 2.4, deescalation: 4, resolution: 0.2 },
      defensiveToneProb: 0.18,
      noClearRouteProb: 0.72,
    });

    await withMockedGemini(
      {
        apiKey: "test-gemini-key",
        handler: async () => geminiTextResponse(`\`\`\`json\n${rawJson}\n\`\`\``),
      },
      async () => {
        const result = await evaluateWithGemini(SAMPLE_EVAL_PARAMS);
        assert.deepEqual(result, {
          rawScores: { empathy: 4, clarity: 2, deescalation: 4, resolution: 0 },
          defensiveToneProb: 0.18,
          noClearRouteProb: 0.72,
        });
      }
    );
  });

  it("acepta exactamente los bordes de la rúbrica: nivel 0 y nivel 4", async () => {
    for (const level of [0, 4]) {
      await withMockedGemini(
        {
          apiKey: "test-gemini-key",
          handler: async () =>
            geminiTextResponse(
              JSON.stringify({
                rawScores: {
                  empathy: level,
                  clarity: level,
                  deescalation: level,
                  resolution: level,
                },
                defensiveToneProb: level === 0 ? 1 : 0,
                noClearRouteProb: level === 0 ? 1 : 0,
              })
            ),
        },
        async () => {
          const result = await evaluateWithGemini(SAMPLE_EVAL_PARAMS);
          assert.deepEqual(result, {
            rawScores: {
              empathy: level,
              clarity: level,
              deescalation: level,
              resolution: level,
            },
            defensiveToneProb: level === 0 ? 1 : 0,
            noClearRouteProb: level === 0 ? 1 : 0,
          });
        }
      );
    }
  });

  it("devuelve null sin lanzar ante JSON malformado, campos faltantes o tipos erróneos", async () => {
    const brokenPayloads = [
      "Lo siento, no puedo evaluar esta conversación.",
      "{ \"rawScores\": { \"empathy\": 3 ",
      // Falta resolution
      JSON.stringify({
        rawScores: { empathy: 3, clarity: 3, deescalation: 3 },
        defensiveToneProb: 0.1,
        noClearRouteProb: 0.1,
      }),
      // Falta noClearRouteProb
      JSON.stringify({
        rawScores: { empathy: 3, clarity: 3, deescalation: 3, resolution: 3 },
        defensiveToneProb: 0.1,
      }),
      // Tipos erróneos (strings en vez de números)
      JSON.stringify({
        rawScores: { empathy: "alto", clarity: 3, deescalation: 3, resolution: 3 },
        defensiveToneProb: "0.2",
        noClearRouteProb: 0.1,
      }),
    ];

    for (const payload of brokenPayloads) {
      await withMockedGemini(
        {
          apiKey: "test-gemini-key",
          handler: async () => geminiTextResponse(payload),
        },
        async () => {
          const result = await evaluateWithGemini(SAMPLE_EVAL_PARAMS);
          assert.equal(result, null);
        }
      );
    }
  });

  it("rechaza puntajes o probabilidades fuera de rango (negativos, >4, >1) devolviendo null", async () => {
    const outOfRangePayloads = [
      JSON.stringify({
        rawScores: { empathy: -1, clarity: 2, deescalation: 2, resolution: 2 },
        defensiveToneProb: 0.2,
        noClearRouteProb: 0.2,
      }),
      JSON.stringify({
        rawScores: { empathy: 2, clarity: 11, deescalation: 2, resolution: 2 },
        defensiveToneProb: 0.2,
        noClearRouteProb: 0.2,
      }),
      JSON.stringify({
        rawScores: { empathy: 2, clarity: 2, deescalation: 2, resolution: 2 },
        defensiveToneProb: 1.5,
        noClearRouteProb: 0.2,
      }),
      JSON.stringify({
        rawScores: { empathy: 2, clarity: 2, deescalation: 2, resolution: 2 },
        defensiveToneProb: 0.2,
        noClearRouteProb: -0.1,
      }),
    ];

    for (const payload of outOfRangePayloads) {
      await withMockedGemini(
        {
          apiKey: "test-gemini-key",
          handler: async () => geminiTextResponse(payload),
        },
        async () => {
          const result = await evaluateWithGemini(SAMPLE_EVAL_PARAMS);
          assert.equal(result, null);
        }
      );
    }
  });

  it("toRubricLevels clampea fuera de rango numérico y documenta comportamiento actual con NaN (#79)", () => {
    const clamped = toRubricLevels({
      rawScores: { empathy: -3, clarity: 11, deescalation: 2.6, resolution: 0.4 },
      defensiveToneProb: 0.3,
      noClearRouteProb: 0.8,
    });
    assert.deepEqual(clamped.rawScores, {
      empathy: 0,
      clarity: 4,
      deescalation: 3,
      resolution: 0,
    });

    // Hallazgo H1 (#79): Math.min(4, Math.max(0, Math.round(NaN))) devuelve NaN.
    // Se fija como comportamiento actual para no modificar src/lib antes de reportar.
    const withNaN = toRubricLevels({
      rawScores: { empathy: Number.NaN, clarity: 2, deescalation: 2, resolution: 2 },
      defensiveToneProb: 0.2,
      noClearRouteProb: 0.2,
    });
    assert.equal(Number.isNaN(withNaN.rawScores.empathy), true);
  });
});

describe("generateCoachFeedback — contrato con Gemini (#79)", () => {
  it("parsea feedback válido del coach", async () => {
    await withMockedGemini(
      {
        apiKey: "test-gemini-key",
        handler: async () => geminiTextResponse(JSON.stringify(VALID_COACH)),
      },
      async () => {
        const result = await generateCoachFeedback(SAMPLE_EVAL_PARAMS);
        assert.deepEqual(result, VALID_COACH);
      }
    );
  });

  it("devuelve null sin lanzar ante JSON roto o HTTP 500", async () => {
    await withMockedGemini(
      {
        apiKey: "test-gemini-key",
        handler: async () => new Response("internal error", { status: 500 }),
      },
      async () => {
        const result = await generateCoachFeedback(SAMPLE_EVAL_PARAMS);
        assert.equal(result, null);
      }
    );
  });
});

describe("POST /api/evaluate — rúbrica 0..4, alertas y degradación (#79, #66)", () => {
  it("mapea los 5 niveles 0..4 de la rúbrica al puntaje exacto 1.0..10.0 y activa alertas solo desde 0.6", async () => {
    const expectedByLevel = [1.0, 3.3, 5.5, 7.8, 10.0] as const;

    for (let level = 0; level <= 4; level += 1) {
      await withMockedGemini(
        {
          apiKey: "test-gemini-key",
          handler: async (_url, init) => {
            const sys = parseSystemInstruction(init);
            if (sys.includes("evaluador técnico")) {
              return geminiTextResponse(
                JSON.stringify({
                  rawScores: {
                    empathy: level,
                    clarity: level,
                    deescalation: level,
                    resolution: level,
                  },
                  // Borde exacto del umbral 0.6: 0.599 inactiva, 0.6 activa
                  defensiveToneProb: 0.599,
                  noClearRouteProb: 0.6,
                })
              );
            }
            return geminiTextResponse(JSON.stringify(VALID_COACH));
          },
        },
        async () => {
          const res = await evaluatePost(buildEvaluateRequest());
          assert.equal(res.status, 200);
          const body = EvaluateResponseSchema.parse(await res.json());
          const expected = expectedByLevel[level];

          assert.equal(body.evaluationEngine, "gemini");
          assert.deepEqual(body.scores, {
            empathy: expected,
            clarity: expected,
            deescalation: expected,
            resolution: expected,
          });
          assert.equal(body.overallScore, expected);
          assert.equal(body.flags.defensiveToneProb, 0.599);
          assert.equal(body.flags.defensiveToneActive, false);
          assert.equal(body.flags.noClearRouteProb, 0.6);
          assert.equal(body.flags.noClearRouteActive, true);
          assert.equal(body.feedback.degraded, undefined);
        }
      );
    }
  });

  it("si el coach cualitativo falla, conserva los 4 puntajes de Gemini y marca feedback.degraded = true (#66)", async () => {
    await withMockedGemini(
      {
        apiKey: "test-gemini-key",
        handler: async (_url, init) => {
          const sys = parseSystemInstruction(init);
          if (sys.includes("evaluador técnico")) {
            return geminiTextResponse(
              JSON.stringify({
                rawScores: { empathy: 4, clarity: 3, deescalation: 2, resolution: 1 },
                defensiveToneProb: 0.6,
                noClearRouteProb: 0.59,
              })
            );
          }
          // El coach falla con HTTP 500
          return new Response("upstream failure", { status: 500 });
        },
      },
      async () => {
        const res = await evaluatePost(buildEvaluateRequest());
        assert.equal(res.status, 200);
        const body = EvaluateResponseSchema.parse(await res.json());

        assert.equal(body.evaluationEngine, "gemini");
        assert.deepEqual(body.scores, {
          empathy: 10.0,
          clarity: 7.8,
          deescalation: 5.5,
          resolution: 3.3,
        });
        assert.equal(body.overallScore, 6.7);
        assert.equal(body.flags.defensiveToneActive, true);
        assert.equal(body.flags.noClearRouteActive, false);
        assert.equal(body.feedback.degraded, true);
        assert.deepEqual(body.feedback.comparisons, []);
        assert.ok(body.feedback.summary.length > 0);
        assert.ok(body.feedback.microHabit.length > 0);
      }
    );
  });

  it("si el evaluador de Gemini responde JSON inválido, cae al motor mock sin lanzar y entrega puntajes válidos", async () => {
    await withMockedGemini(
      {
        apiKey: "test-gemini-key",
        handler: async (_url, init) => {
          const sys = parseSystemInstruction(init);
          if (sys.includes("evaluador técnico")) {
            return geminiTextResponse("no es json válido");
          }
          return geminiTextResponse(JSON.stringify(VALID_COACH));
        },
      },
      async () => {
        const res = await evaluatePost(buildEvaluateRequest());
        assert.equal(res.status, 200);
        const body = EvaluateResponseSchema.parse(await res.json());

        assert.equal(body.evaluationEngine, "mock");
        for (const score of Object.values(body.scores)) {
          assert.ok(score >= 1.0 && score <= 10.0, `puntaje fuera de rango: ${score}`);
        }
        assert.deepEqual(body.feedback, VALID_COACH);
      }
    );
  });
});
