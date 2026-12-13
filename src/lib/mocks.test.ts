/**
 * Pruebas del evaluador heurístico de respaldo (issue #9).
 * Casos escritos aparte del set de calibración (`calibration-set.ts`), con otro
 * vocabulario, para detectar si el evaluador se ajustó solo a esos 12 casos.
 * Ejecutar: npx tsx --test src/lib/mocks.test.ts
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { evaluateHeuristically, generateMockScenarioDraft } from "@/lib/mocks";
import { ScenarioDraftSchema, type TranscriptTurn } from "@/lib/schemas";

type Expected = {
  scores: [empathy: number, clarity: number, deescalation: number, resolution: number];
  defensiveTone: boolean;
  noClearRoute: boolean;
};

const CASES: { name: string; transcript: TranscriptTurn[]; expected: Expected }[] = [
  {
    name: "excelente sin saludo formal, confirma con otras palabras",
    transcript: [
      { role: "citizen", text: "Necesito el certificado de residencia y no sé dónde pedirlo." },
      { role: "server", text: "Claro que sí, señora Marta, aquí la oriento. Ese certificado se pide en línea: primero entra a la página de la alcaldía, luego llena el formulario con su cédula." },
      { role: "citizen", text: "¿Y cuánto se demora?" },
      { role: "server", text: "Llega al correo en cinco días hábiles. ¿Quiere que repasemos juntas los pasos para que no le quede ninguna duda?" },
    ],
    expected: { scores: [3, 4, 3, 4], defensiveTone: false, noClearRoute: false },
  },
  {
    name: "malo: culpa al ciudadano y se niega a explicar",
    transcript: [
      { role: "citizen", text: "Oiga, ¿por qué me rechazaron la solicitud?" },
      { role: "server", text: "Porque usted no leyó bien. Eso está clarito en la página, no es culpa mía que no entienda." },
      { role: "citizen", text: "¿Me puede explicar?" },
      { role: "server", text: "No tengo tiempo para eso. Lea otra vez." },
    ],
    expected: { scores: [0, 1, 0, 0], defensiveTone: true, noClearRoute: true },
  },
  {
    name: "regular: amable pero sin ruta ni confirmación",
    transcript: [
      { role: "citizen", text: "Vengo a preguntar por el subsidio de transporte." },
      { role: "server", text: "Buenas tardes, con gusto. Ese programa cambió hace poco." },
      { role: "citizen", text: "¿Y qué tengo que hacer?" },
      { role: "server", text: "Depende de su caso, hay varias opciones según la convocatoria." },
    ],
    expected: { scores: [3, 1, 2, 1], defensiveTone: false, noClearRoute: true },
  },
  {
    name: "regular: ruta clara, tono neutro, sin confirmar",
    transcript: [
      { role: "citizen", text: "¿Dónde pago el impuesto del carro?" },
      { role: "server", text: "En cualquier banco autorizado con el recibo. El recibo lo descarga en la página de Hacienda con la placa." },
    ],
    expected: { scores: [2, 3, 2, 2], defensiveTone: false, noClearRoute: true },
  },
  {
    name: "remite a otra entidad sin verificar (ping-pong)",
    transcript: [
      { role: "citizen", text: "Quiero poner una queja por un hueco en la calle." },
      { role: "server", text: "Buenos días. Eso no es de aquí, creo que es del IDU. Mejor vaya allá y pregunte." },
    ],
    expected: { scores: [3, 2, 2, 1], defensiveTone: false, noClearRoute: true },
  },
];

describe("evaluateHeuristically: casos fuera del set de calibración", () => {
  for (const { name, transcript, expected } of CASES) {
    it(name, () => {
      const result = evaluateHeuristically(transcript);
      const got = [
        result.rawScores.empathy,
        result.rawScores.clarity,
        result.rawScores.deescalation,
        result.rawScores.resolution,
      ];
      got.forEach((score, i) => {
        assert.ok(Number.isInteger(score) && score >= 0 && score <= 4);
        // Mismo criterio que scripts/calibrar-evaluador.ts: ±1 del esperado.
        assert.ok(
          Math.abs(score - expected.scores[i]) <= 1,
          `competencia ${i}: obtuvo ${score}, esperado ${expected.scores[i]}`
        );
      });
      assert.equal(result.defensiveToneProb >= 0.6, expected.defensiveTone);
      assert.equal(result.noClearRouteProb >= 0.6, expected.noClearRoute);
    });
  }
});

describe("evaluateHeuristically: bordes", () => {
  it("'no se preocupe' no cuenta como devolver sin ruta", () => {
    const result = evaluateHeuristically([
      { role: "server", text: "No se preocupe. Le imprimo otra copia hoy en esta ventanilla. ¿Le quedó claro?" },
    ]);
    assert.equal(result.rawScores.resolution, 4);
    assert.ok(result.noClearRouteProb < 0.6);
  });

  it("da lo mismo con o sin tildes", () => {
    const withAccents = evaluateHeuristically([
      { role: "server", text: "Qué pena, siéntese tranquilo. ¿Le quedó claro el trámite?" },
    ]);
    const withoutAccents = evaluateHeuristically([
      { role: "server", text: "Que pena, sientese tranquilo. ¿Le quedo claro el tramite?" },
    ]);
    assert.deepEqual(withAccents, withoutAccents);
  });

  it("confirmar en jerga no alcanza el máximo de resolución", () => {
    const result = evaluateHeuristically([
      { role: "server", text: "Debe acreditar los soportes conforme a la resolución vigente en la ventanilla 2. ¿Le quedó claro?" },
    ]);
    assert.equal(result.rawScores.resolution, 3);
    assert.ok(result.rawScores.clarity <= 1);
  });

  it("despachar una vez enfría el trato sin marcar tono defensivo", () => {
    const result = evaluateHeuristically([
      { role: "server", text: "Falta la copia de la cédula. Vuelva a esta ventanilla. Siguiente." },
    ]);
    assert.ok(result.rawScores.empathy <= 1);
    assert.ok(result.defensiveToneProb < 0.6);
  });
});

describe("generateMockScenarioDraft: usa el protocolo pegado (sin IA)", () => {
  const entityId = "11111111-1111-4111-8111-111111111102"; // Alcaldías Locales
  const draftFrom = (rawText: string) =>
    ScenarioDraftSchema.parse(generateMockScenarioDraft({ entityId, sourceType: "text", rawText }));

  it("reconoce población, trámite y acciones del protocolo", () => {
    const draft = draftFrom(
      "Protocolo de atención a personas campesinas en la Alcaldía Local de Sumapaz: saludar por el nombre, verificar si requiere acompañamiento, explicar en lenguaje sencillo los requisitos del registro de predios rurales y confirmar al final que la persona entendió los pasos y los tiempos de respuesta."
    );
    assert.match(draft.citizenPersona, /campesino/);
    assert.equal(draft.title, "Atención a persona campesina: registro de predios rurales en Alcaldías Locales");
    assert.match(draft.initialMessage, /con el registro de predios rurales/);
    assert.deepEqual(draft.protocolPoints, [
      "Saludar por el nombre.",
      "Verificar si requiere acompañamiento.",
      "Confirmar al final que la persona entendió los pasos y los tiempos de respuesta.",
    ]);
  });

  it("siempre incluye la confirmación P2.9, aunque el protocolo no la mencione", () => {
    const draft = draftFrom(
      "Atención a población migrante venezolana con PPT para la solicitud de afiliación al régimen subsidiado. Informar que el PPT es documento válido; orientar sobre los pasos en la EPS; evitar pedir cédula colombiana."
    );
    assert.match(draft.citizenPersona, /migrante/);
    assert.match(draft.initialMessage, /PPT/);
    assert.equal(draft.protocolPoints[0], "Informar que el PPT es documento válido.");
    assert.match(draft.protocolPoints[2], /P2\.9/);
  });

  it("detecta la población aunque el texto venga sin tildes", () => {
    const draft = draftFrom("Atencion a comunidad indigena para la inscripcion de nacimientos: hablar despacio y confirmar que entendio.");
    assert.match(draft.citizenPersona, /indígena/);
  });

  it("sin población ni acciones, usa el perfil y los puntos genéricos, pero nombra el trámite", () => {
    const draft = draftFrom(
      "El trámite del certificado de residencia se solicita en línea con el documento de identidad y un recibo de servicios públicos."
    );
    assert.match(draft.citizenPersona, /Claudia Marcela Díaz/);
    assert.match(draft.title, /certificado de residencia en Alcaldías Locales$/);
    assert.match(draft.protocolPoints[2], /P2\.9/);
  });

  it("desde una URL sin texto devuelve un borrador válido", () => {
    const draft = ScenarioDraftSchema.parse(
      generateMockScenarioDraft({ entityId, sourceType: "url", sourceUrl: "https://www.habitatbogota.gov.co/" })
    );
    assert.equal(draft.sourceMode, "mock");
    assert.equal(draft.sourceUrl, "https://www.habitatbogota.gov.co/");
    assert.equal(draft.protocolPoints.length, 3);
  });
});
