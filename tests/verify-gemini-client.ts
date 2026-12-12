/**
 * Verificación reproducible del cliente Gemini (issue #4).
 *
 * Sustituye `fetch` por dobles, así que no necesita red ni `GEMINI_API_KEY`.
 * Ejecutar con `pnpm test:client`; añade `-- --no-timeout` para omitir la prueba
 * de timeout, que tarda unos 24 s porque el cliente espera los 12 s reales.
 */
import { z } from "zod";
import { callGeminiJson } from "../src/lib/ai/gemini-client";

const Schema = z.object({ reply: z.string() });
const originalFetch = globalThis.fetch;
const originalConsoleError = console.error;

let checks = 0;
let failures = 0;

interface Call {
  url: string;
  init: RequestInit;
}

interface RunResult {
  calls: Call[];
  result: unknown;
  logs: string[];
}

function check(name: string, condition: boolean, detail: string): void {
  checks += 1;
  if (!condition) failures += 1;
  console.log(`${condition ? "PASS" : "FAIL"} ${name} | ${detail}`);
}

function requestUrl(input: RequestInfo | URL): string {
  if (typeof input === "string") return input;
  if (input instanceof URL) return input.href;
  return input.url;
}

function bodyText(call: Call | undefined): string {
  const body = call?.init.body;
  return typeof body === "string" ? body : "";
}

function stubFetch(handler: () => Response): Call[] {
  const calls: Call[] = [];
  globalThis.fetch = ((input: RequestInfo | URL, init?: RequestInit) => {
    calls.push({ url: requestUrl(input), init: init ?? {} });
    return Promise.resolve(handler());
  }) as unknown as typeof fetch;
  return calls;
}

function captureErrors(): string[] {
  const logs: string[] = [];
  console.error = (...args: unknown[]) => {
    logs.push(args.map(String).join(" "));
  };
  return logs;
}

const jsonResponse = (text: string, status = 200): Response =>
  new Response(
    JSON.stringify({ candidates: [{ content: { parts: [{ text }] } }] }),
    { status }
  );

const statusResponse = (status: number): Response =>
  new Response("{}", { status });

async function run(handler: () => Response, withKey = true): Promise<RunResult> {
  const calls = stubFetch(handler);
  const logs = captureErrors();
  if (withKey) {
    process.env.GEMINI_API_KEY = "test-key";
  } else {
    delete process.env.GEMINI_API_KEY;
  }
  const result = await callGeminiJson({
    systemInstruction: "sistema de prueba",
    userPrompt: "prompt de prueba",
    schema: Schema,
  });
  return { calls, result, logs };
}

function expectAttempts(name: string, outcome: RunResult, expected: number): void {
  check(
    name,
    outcome.calls.length === expected,
    `intentos=${outcome.calls.length}, esperado=${expected}`
  );
}

function requestBody(call: Call | undefined): Record<string, unknown> {
  return JSON.parse(bodyText(call)) as Record<string, unknown>;
}

function promptText(call: Call | undefined): string {
  const contents = requestBody(call).contents as { parts: { text: string }[] }[];
  return contents[0]?.parts[0]?.text ?? "";
}

function isApproximately(value: unknown, expected: number): boolean {
  return typeof value === "number" && Math.abs(value - expected) < 0.001;
}

async function main(): Promise<void> {
  // Contrato base: sin llave no hay red, la degradación es silenciosa.
  const noKey = await run(() => jsonResponse('{"reply":"hola"}'), false);
  check(
    "sin GEMINI_API_KEY: null y cero peticiones",
    noKey.result === null && noKey.calls.length === 0,
    `intentos=${noKey.calls.length}, resultado=${JSON.stringify(noKey.result)}`
  );

  // Camino feliz: un intento, objeto validado y contrato exacto de la petición.
  const ok = await run(() => jsonResponse('{"reply":"hola"}'));
  check(
    "éxito: objeto validado en un intento",
    JSON.stringify(ok.result) === '{"reply":"hola"}' && ok.calls.length === 1,
    `intentos=${ok.calls.length}, resultado=${JSON.stringify(ok.result)}`
  );
  check(
    "petición: endpoint y modelo por defecto",
    ok.calls[0]?.url ===
      "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent",
    String(ok.calls[0]?.url)
  );
  const headers = (ok.calls[0]?.init.headers ?? {}) as unknown as Record<string, string>;
  check(
    "petición: cabecera x-goog-api-key",
    headers["x-goog-api-key"] === "test-key",
    JSON.stringify(Object.keys(headers))
  );
  const generationConfig = requestBody(ok.calls[0]).generationConfig as Record<string, unknown>;
  check(
    "petición: JSON estricto y temperatura de 0.3",
    generationConfig.responseMimeType === "application/json" &&
      isApproximately(generationConfig.temperature, 0.3),
    JSON.stringify(generationConfig)
  );

  // Errores transitorios: conservan el reintento único.
  for (const status of [429, 500, 503]) {
    // El doble de fetch es global, así que los casos corren en serie a propósito.
    const transient = await run(() => statusResponse(status)); // NOSONAR
    expectAttempts(`HTTP ${status}: transitorio, 2 intentos`, transient, 2);
    check(
      `HTTP ${status}: null`,
      transient.result === null,
      `resultado=${JSON.stringify(transient.result)}`
    );
  }

  // Errores permanentes: un solo intento y rastro en el log.
  for (const status of [400, 401, 403, 404]) {
    // El doble de fetch es global, así que los casos corren en serie a propósito.
    const permanent = await run(() => statusResponse(status)); // NOSONAR
    expectAttempts(`HTTP ${status}: permanente, 1 intento`, permanent, 1);
    check(
      `HTTP ${status}: null y log de error permanente`,
      permanent.result === null &&
        permanent.logs.some((line) => line.includes("permanente")),
      `resultado=${JSON.stringify(permanent.result)}, logs=${permanent.logs.length}`
    );
  }

  // JSON sintácticamente válido pero fuera de esquema: gasta el reintento.
  const invalidSchema = await run(() => jsonResponse('{"wrong":1}'));
  expectAttempts("JSON fuera de esquema: 2 intentos", invalidSchema, 2);
  check(
    "JSON fuera de esquema: null y log de ZodError",
    invalidSchema.result === null &&
      invalidSchema.logs.some((line) => line.includes("ZodError")),
    `resultado=${JSON.stringify(invalidSchema.result)}, logs=${invalidSchema.logs.join(" / ")}`
  );
  check(
    "refuerzo de instrucción solo en el segundo intento",
    !promptText(invalidSchema.calls[0]).includes("ÚNICAMENTE") &&
      promptText(invalidSchema.calls[1]).includes("ÚNICAMENTE"),
    "intento 1 sin refuerzo, intento 2 con refuerzo"
  );

  // Respuesta sin candidatos cuenta como fallo y reintenta.
  const empty = await run(() => new Response("{}", { status: 200 }));
  expectAttempts("respuesta sin texto: 2 intentos", empty, 2);
  check(
    "respuesta sin texto: null y log",
    empty.result === null && empty.logs.some((line) => line.includes("sin texto")),
    `resultado=${JSON.stringify(empty.result)}, logs=${empty.logs.length}`
  );

  // Timeout real: 12 s por intento, dos intentos, causa registrada.
  if (!process.argv.includes("--no-timeout")) {
    process.env.GEMINI_API_KEY = "test-key";
    const aborts: number[] = [];
    const hangingUrls: string[] = [];
    // El doble rechaza con un Error genérico a propósito: el timeout debe detectarse
    // por la señal abortada, no por el nombre del error que lance `fetch`.
    globalThis.fetch = ((input: RequestInfo | URL, init?: RequestInit) => {
      hangingUrls.push(requestUrl(input));
      return new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => {
          aborts.push(1);
          reject(new Error("aborted"));
        });
      });
    }) as unknown as typeof fetch;
    const logs = captureErrors();
    const startedAt = Date.now();
    const timedOut = await callGeminiJson({
      systemInstruction: "sistema de prueba",
      userPrompt: "prompt de prueba",
      schema: Schema,
    });
    const elapsedMs = Date.now() - startedAt;
    check(
      "timeout: 2 intentos y null",
      aborts.length === 2 && timedOut === null && hangingUrls.length === 2,
      `intentos=${aborts.length}, resultado=${JSON.stringify(timedOut)}`
    );
    check(
      "timeout: ~24 s en total",
      elapsedMs >= 23_000 && elapsedMs <= 27_000,
      `${Math.round(elapsedMs / 1000)} s`
    );
    check(
      "timeout: causa registrada",
      logs.some((line) => line.includes("timeout de 12s")),
      logs.join(" / ")
    );
  } else {
    console.log("SKIP timeout | omitido con --no-timeout");
  }

  globalThis.fetch = originalFetch;
  console.error = originalConsoleError;
  console.log(
    `\n${failures === 0 ? "GREEN" : "RED"}: ${checks - failures}/${checks} comprobaciones`
  );
  process.exit(failures === 0 ? 0 : 1);
}

void main();
