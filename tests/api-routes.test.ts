/**
 * Suite de rutas API (#78). Corre in-process con `tsx --test`: no levanta servidor,
 * no contacta la red y no toca PostgreSQL. Cada handler se invoca como función y se
 * afirma la `Response` real de Next, nunca un helper interno.
 *
 * Los branches de sesión (login exitoso, `/me`, `logout`, `change-password`) no viven
 * acá: dependen de `cookies()` de `next/headers`, que lanza fuera de un request scope
 * de Next. Ver #82.
 */
import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it } from "node:test";

import { POST as loginPost } from "@/app/api/auth/login/route";
import { POST as chatPost } from "@/app/api/chat/route";
import { GET as entitiesGet } from "@/app/api/entities/route";
import { POST as evaluatePost } from "@/app/api/evaluate/route";
import { POST as createScenarioPost } from "@/app/api/scenarios/route";
import { POST as generateScenarioPost } from "@/app/api/scenarios/generate/route";
import { StrictScenarioGenerationSchema } from "@/lib/ai/scenario-gen";
import {
  EntitiesResponseSchema,
  EvaluateResponseSchema,
  MAX_SERVER_TURNS,
  ScenarioDraftSchema,
} from "@/lib/schemas";
import type {
  EntitiesResponse,
  GenerateScenarioRequest,
  ScenarioDraft,
} from "@/lib/schemas";
import {
  assertNoInternalsLeak,
  jsonRequest,
  rawRequest,
  readJson,
} from "./helpers/http";

/**
 * Variables que cambian el comportamiento de las rutas. Se limpian antes de cada test
 * para que la suite sea determinista con cualquier `.env` o entorno de CI.
 */
const MANAGED_ENV = [
  "DATABASE_URL",
  "GEMINI_API_KEY",
  "FIRECRAWL_API_KEY",
  "JWT_SECRET",
  "AUTH_PEPPER",
] as const;

const SECRET = "secreto-de-prueba-con-mas-de-32-caracteres";

function isolateEnv() {
  const saved = new Map<string, string | undefined>();
  return {
    clear() {
      for (const key of MANAGED_ENV) {
        saved.set(key, process.env[key]);
        delete process.env[key];
      }
    },
    restore() {
      for (const key of MANAGED_ENV) {
        const value = saved.get(key);
        if (value === undefined) delete process.env[key];
        else process.env[key] = value;
      }
    },
  };
}

async function readCatalog(): Promise<EntitiesResponse> {
  const payload = await readJson(await entitiesGet());
  const parsed = EntitiesResponseSchema.safeParse(payload);
  assert.equal(parsed.success, true, "el catálogo debe cumplir EntitiesResponseSchema");
  return payload as EntitiesResponse;
}

async function firstEntityId(): Promise<string> {
  const catalog = await readCatalog();
  const entity = catalog.entities[0];
  assert.ok(entity, "el catálogo mock debe traer al menos una entidad");
  return entity.id;
}

describe("GET /api/entities (S1)", () => {
  const env = isolateEnv();
  beforeEach(env.clear);
  afterEach(env.restore);

  it("responde 200 con el contrato de entidades y sin caché", async () => {
    const res = await entitiesGet();

    assert.equal(res.status, 200);
    assert.equal(res.headers.get("cache-control"), "no-store");

    const payload = await readJson(res);
    const parsed = EntitiesResponseSchema.safeParse(payload);

    assert.equal(parsed.success, true, "el cuerpo debe cumplir EntitiesResponseSchema");
    assert.equal(payload.source, "mock", "sin DATABASE_URL el catálogo cae al store en memoria");
  });

  it("no inventa entidades: cada una trae id, slug y nombre no vacíos", async () => {
    const catalog = await readCatalog();

    assert.ok(Array.isArray(catalog.entities));
    assert.ok(catalog.entities.length > 0, "el catálogo mock no puede quedar vacío");

    for (const entity of catalog.entities) {
      assert.ok(entity.id.length > 0, "toda entidad necesita id");
      assert.ok(entity.slug.length > 0, "toda entidad necesita slug");
      assert.ok(entity.name.length > 0, "toda entidad necesita nombre");
    }
  });
});

describe("POST /api/scenarios/generate (S2, S3)", () => {
  const env = isolateEnv();
  beforeEach(env.clear);
  afterEach(env.restore);

  it("responde 500 genérico cuando el cuerpo no es JSON (contrato de #78)", async () => {
    // Criterio acordado en #78: el handler no guarda el parseo de `req.json()`, así que un
    // cuerpo malformado cae en el catch general y responde 500. `login` sí responde 400 en
    // el mismo caso: la asimetría es consciente y queda fijada, no es un olvido.
    const res = await generateScenarioPost(
      rawRequest("/api/scenarios/generate", "esto no es json")
    );

    assert.equal(res.status, 500);

    const payload = await readJson(res);
    assert.equal(payload.error, "No fue posible generar el borrador de escenario.");
    assertNoInternalsLeak(payload);
  });

  for (const { case: name, body } of [
    {
      case: "falta entityId",
      body: { sourceType: "text", rawText: "a".repeat(40) },
    },
    {
      case: "sourceType desconocido",
      body: { entityId: "cualquiera", sourceType: "pdf" },
    },
    {
      case: "sourceUrl que no es URL",
      body: { entityId: "cualquiera", sourceType: "url", sourceUrl: "no-es-una-url" },
    },
    {
      case: "rawText demasiado corto en modo texto",
      body: { entityId: "cualquiera", sourceType: "text", rawText: "muy corto" },
    },
  ]) {
    it(`rechaza con 400 validado por Zod: ${name}`, async () => {
      const res = await generateScenarioPost(
        jsonRequest("/api/scenarios/generate", body)
      );

      assert.equal(res.status, 400);

      const payload = await readJson(res);
      assert.equal(payload.error, "Solicitud inválida para /api/scenarios/generate.");
      assert.ok(payload.issues, "el 400 debe traer el detalle de Zod en `issues`");
      assertNoInternalsLeak(payload);
    });
  }

  it("responde 404 cuando la entidad no está en el catálogo", async () => {
    const res = await generateScenarioPost(
      jsonRequest("/api/scenarios/generate", {
        entityId: "entidad-que-no-existe",
        sourceType: "text",
        rawText:
          "Protocolo de atención: saludar con calidez, explicar los requisitos y confirmar comprensión.",
      } satisfies GenerateScenarioRequest)
    );

    assert.equal(res.status, 404);

    const payload = await readJson(res);
    assert.equal(payload.error, "La entidad no existe en el catálogo.");
  });

  it("sin llaves de IA cae al borrador mock con P2.9 garantizado (pin del fix #77)", async () => {
    const entityId = await firstEntityId();
    const res = await generateScenarioPost(
      jsonRequest("/api/scenarios/generate", {
        entityId,
        sourceType: "url",
        sourceUrl: "https://www.alcaldiabogota.gov.co/portal/protocolo-de-atencion",
      } satisfies GenerateScenarioRequest)
    );

    assert.equal(res.status, 200);

    const payload = await readJson(res);
    const parsed = ScenarioDraftSchema.safeParse(payload);
    assert.equal(parsed.success, true, "el borrador debe cumplir ScenarioDraftSchema");

    const draft = payload as ScenarioDraft;
    assert.equal(draft.sourceMode, "mock", "sin GEMINI_API_KEY el modo es mock, no firecrawl");
    assert.equal(draft.protocolPoints.length, 3);
    assert.ok(
      draft.protocolPoints.some((point) => /P2\.9/.test(point)),
      "el borrador mock siempre incluye la confirmación P2.9"
    );
    assert.equal(draft.sourceUrl, "https://www.alcaldiabogota.gov.co/portal/protocolo-de-atencion");
  });

  it("el borrador mock lee el protocolo pegado y aplica enfoque diferencial (pin del fix #77)", async () => {
    // Antes del fix #77 este caso devolvía siempre el mismo perfil genérico.
    const entityId = await firstEntityId();
    const res = await generateScenarioPost(
      jsonRequest("/api/scenarios/generate", {
        entityId,
        sourceType: "text",
        rawText:
          "Protocolo de atención a población campesina de Sumapaz. Se debe saludar por el nombre, explicar los requisitos del registro de predios rurales en máximo tres pasos y confirmar que la persona entendió antes de cerrar la atención.",
      } satisfies GenerateScenarioRequest)
    );

    assert.equal(res.status, 200);

    const draft = (await readJson(res)) as ScenarioDraft;
    assert.equal(draft.sourceMode, "mock");
    assert.equal(draft.protocolPoints.length, 3);
    assert.match(
      draft.citizenPersona,
      /campesin/i,
      "el perfil debe derivarse del texto pegado, no ser el genérico"
    );
    assert.match(draft.title, /predios/i, "el título nombra el trámite detectado");

    // La confirmación P2.9 se toma del protocolo pegado cuando existe; en ese caso no
    // lleva el sufijo literal "(criterio P2.9)" que sí trae el borrador genérico.
    const confirmation = draft.protocolPoints.at(-1);
    assert.ok(confirmation, "el borrador siempre trae tres puntos");
    assert.match(
      confirmation,
      /confirmar|entendi[oó]|comprensi[oó]n/i,
      "el último punto siempre cierra confirmando comprensión (P2.9)"
    );
  });

  for (const { label, rawText } of [
    {
      label: "palabras inventadas pronunciables",
      rawText: "bata molo rupi sana leko fira nobe zuka",
    },
    {
      label: "repetición de una misma palabra",
      rawText: "hola hola hola hola hola hola hola hola",
    },
  ]) {
    it(`bloquea con 400 en sourceType=text antes de llamar a IA o mock: ${label}`, async () => {
      const entityId = await firstEntityId();
      const res = await generateScenarioPost(
        jsonRequest("/api/scenarios/generate", {
          entityId,
          sourceType: "text",
          rawText,
        })
      );

      assert.equal(res.status, 400);
      const payload = await readJson(res);
      assert.equal(payload.error, "Solicitud inválida para /api/scenarios/generate.");
      assert.ok(payload.issues, "el 400 debe traer el detalle de Zod en `issues`");
    });
  }

  it("StrictScenarioGenerationSchema valida borrador completo y rechazo semántico", () => {
    const accepted = StrictScenarioGenerationSchema.safeParse({
      valid: true,
      title: "Orientación de subsidio en ventanilla",
      tramiteContext: "Ciudadano consulta requisitos para radicar solicitud de subsidio habitacional.",
      citizenPersona: "Marta Lucía, 49 años, madre cabeza de hogar preocupada por perder el turno.",
      initialMessage: "Buenos días, me pidieron varios papeles y no entiendo cuál radico primero.",
      protocolPoints: [
        "Saludar con calidez y sin jerga.",
        "Explicar los 3 documentos en orden.",
        "Confirmar comprensión ciudadana (P2.9).",
      ],
    });
    assert.equal(accepted.success, true);

    const rejected = StrictScenarioGenerationSchema.safeParse({
      valid: false,
      reason: "El texto no describe un trámite o situación de atención ciudadana coherente.",
    });
    assert.equal(rejected.success, true);
  });
});

describe("POST /api/scenarios (S4)", () => {
  const env = isolateEnv();
  beforeEach(env.clear);
  afterEach(env.restore);

  async function validScenario() {
    return {
      entityId: await firstEntityId(),
      title: "Registro de predios rurales en Sumapaz",
      tramiteContext:
        "Un ciudadano campesino necesita registrar su predio rural sin devoluciones innecesarias.",
      citizenPersona: "Don Arnulfo Quevedo, 63 años, campesino de una vereda.",
      initialMessage: "Buenos días, vengo desde la vereda por el registro de predios rurales.",
      protocolPoints: [
        "Saludar con calidez y validar la inquietud.",
        "Explicar los requisitos en tres pasos.",
        "Confirmar comprensión ciudadana antes de cerrar (P2.9).",
      ],
    };
  }

  it("rechaza con 400 una sourceUrl malformada", async () => {
    const res = await createScenarioPost(
      jsonRequest("/api/scenarios", {
        ...(await validScenario()),
        sourceUrl: "no-es-una-url",
      })
    );

    assert.equal(res.status, 400);

    const payload = await readJson(res);
    assert.equal(payload.error, "Solicitud inválida para /api/scenarios.");
    assert.ok(payload.issues, "el 400 debe traer el detalle de Zod en `issues`");
    assertNoInternalsLeak(payload);
  });

  it("acepta sourceUrl nula: la validación de URL no bloquea escenarios escritos a mano", async () => {
    const res = await createScenarioPost(
      jsonRequest("/api/scenarios", { ...(await validScenario()), sourceUrl: null })
    );

    assert.equal(res.status, 201);
  });
});

describe("POST /api/auth/login sin sesión (S5)", () => {
  const env = isolateEnv();
  beforeEach(env.clear);
  afterEach(env.restore);

  const credentials = { document: "10203040", password: "clave-de-prueba" };

  it("responde 503 cuando falta configuración de auth", async () => {
    const res = await loginPost(jsonRequest("/api/auth/login", credentials));

    assert.equal(res.status, 503);
    assert.equal(res.headers.get("cache-control"), "no-store");

    const payload = await readJson(res);
    assert.equal(payload.error, "La autenticación no está configurada en este entorno.");
  });

  it("responde 503 cuando la auth está configurada pero falta la base de datos", async () => {
    process.env.JWT_SECRET = SECRET;
    process.env.AUTH_PEPPER = SECRET;

    const res = await loginPost(jsonRequest("/api/auth/login", credentials));

    assert.equal(res.status, 503);

    const payload = await readJson(res);
    assert.equal(payload.error, "La autenticación requiere la base de datos compartida.");
  });

  it("responde 400 con body no-JSON, no 500", async () => {
    process.env.JWT_SECRET = SECRET;
    process.env.AUTH_PEPPER = SECRET;
    process.env.DATABASE_URL = "postgres://fake:fake@localhost:5432/fake";

    const res = await loginPost(
      rawRequest("/api/auth/login", "esto no es json")
    );

    assert.equal(res.status, 400);

    const payload = await readJson(res);
    assert.equal(payload.error, "El cuerpo de la solicitud no es JSON válido.");
    assertNoInternalsLeak(payload);
  });

  it("responde 400 cuando el documento o la contraseña no cumplen el contrato", async () => {
    process.env.JWT_SECRET = SECRET;
    process.env.AUTH_PEPPER = SECRET;
    process.env.DATABASE_URL = "postgres://fake:fake@localhost:5432/fake";

    const res = await loginPost(
      jsonRequest("/api/auth/login", { document: "12", password: "" })
    );

    assert.equal(res.status, 400);

    const payload = await readJson(res);
    assert.equal(payload.error, "Documento o contraseña con formato inválido.");
    assertNoInternalsLeak(payload);
  });
});

describe("POST /api/chat y POST /api/evaluate con hasta 10 iteraciones y reseña ciudadana", () => {
  const env = isolateEnv();
  beforeEach(env.clear);
  afterEach(env.restore);

  it("acepta 10 turnos del servidor en /api/chat y propaga citizenReview en /api/evaluate", async () => {
    const catalog = await readCatalog();
    const entity = catalog.entities[0];
    const scenario = catalog.scenarios.find((s) => s.entityId === entity.id);
    assert.ok(entity && scenario);

    const longTranscript = Array.from({ length: MAX_SERVER_TURNS }, (_, i) => [
      { role: "citizen" as const, text: `Turno ciudadano ${i + 1}` },
      { role: "server" as const, text: `Con gusto le explico paso ${i + 1} en ventanilla.` },
    ]).flat();

    const chatRes = await chatPost(
      jsonRequest("/api/chat", {
        entityId: entity.id,
        scenarioId: scenario.id,
        transcript: longTranscript,
      })
    );
    assert.equal(chatRes.status, 200);
    const chatPayload = await readJson(chatRes);
    assert.equal(chatPayload.shouldWrapUp, true);
    assert.equal(chatPayload.closureReason, "resolved");

    const evalRes = await evaluatePost(
      jsonRequest("/api/evaluate", {
        entityId: entity.id,
        scenarioId: scenario.id,
        serverName: "Servidor Demo",
        transcript: [
          { role: "citizen", text: scenario.initialMessage },
          { role: "server", text: "No me importa, lárguese de aquí." },
        ],
        citizenReview: {
          outcome: "abandoned",
          comment: "Me retiré de la ventanilla por el trato agresivo.",
        },
      })
    );
    assert.equal(evalRes.status, 200);
    const evalPayload = await readJson(evalRes);
    const parsedEval = EvaluateResponseSchema.safeParse(evalPayload);
    assert.equal(parsedEval.success, true);
    assert.equal(parsedEval.data.citizenReview?.outcome, "abandoned");
    assert.equal(parsedEval.data.flags.defensiveToneActive, true);
  });
});
