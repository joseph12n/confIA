/**
 * Verificación reproducible de la integración Firecrawl (issue #6).
 *
 * Sustituye `fetch` por dobles, así que no necesita red ni `FIRECRAWL_API_KEY`.
 * Ejecutar con `pnpm test:firecrawl`; añade `-- --no-timeout` para omitir la prueba
 * de timeout, que tarda unos 10 s porque el límite real es de 10 s.
 */
import {
  FIRECRAWL_MAX_CHARS,
  isFirecrawlConfigured,
  scrapeOfficialUrl,
  truncateOfficialContent,
} from "../src/lib/ai/firecrawl";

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
  result: string | null;
  logs: string[];
}

const SAMPLE_URL = "https://bogota.gov.co/servicios/tramite-de-ejemplo";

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

function scrapeResponse(markdown: string, success = true): Response {
  return new Response(JSON.stringify({ success, data: { markdown } }), {
    status: 200,
  });
}

const statusResponse = (status: number): Response => new Response("{}", { status });

async function run(
  handler: () => Response,
  withKey = true
): Promise<RunResult> {
  const calls = stubFetch(handler);
  const logs = captureErrors();
  if (withKey) {
    process.env.FIRECRAWL_API_KEY = "test-key";
  } else {
    delete process.env.FIRECRAWL_API_KEY;
  }
  const result = await scrapeOfficialUrl(SAMPLE_URL);
  return { calls, result, logs };
}

function requestBody(call: Call | undefined): Record<string, unknown> {
  const body = call?.init.body;
  return JSON.parse(typeof body === "string" ? body : "{}") as Record<string, unknown>;
}

async function main(): Promise<void> {
  // Sin llave no se llama al servicio.
  const noKey = await run(() => scrapeResponse("contenido oficial"), false);
  check(
    "sin FIRECRAWL_API_KEY: null y cero peticiones",
    noKey.result === null && noKey.calls.length === 0,
    `peticiones=${noKey.calls.length}, resultado=${JSON.stringify(noKey.result)}`
  );

  // Petición real al endpoint v1/scrape con el contrato que exige la issue #6.
  const ok = await run(() => scrapeResponse("Trámite de ejemplo en la Alcaldía."));
  check(
    "éxito: devuelve el markdown",
    ok.result === "Trámite de ejemplo en la Alcaldía.",
    JSON.stringify(ok.result)
  );
  check(
    "petición: endpoint de Firecrawl",
    ok.calls[0]?.url === "https://api.firecrawl.dev/v1/scrape" &&
      ok.calls[0]?.init.method === "POST",
    `${ok.calls[0]?.init.method} ${String(ok.calls[0]?.url)}`
  );
  const headers = (ok.calls[0]?.init.headers ?? {}) as unknown as Record<string, string>;
  check(
    "petición: cabecera Authorization Bearer",
    headers.Authorization === "Bearer test-key",
    JSON.stringify(Object.keys(headers))
  );
  const body = requestBody(ok.calls[0]);
  check(
    "petición: URL, markdown y onlyMainContent",
    body.url === SAMPLE_URL &&
      JSON.stringify(body.formats) === '["markdown"]' &&
      body.onlyMainContent === true,
    JSON.stringify(body)
  );

  // El recorte de 7.000 caracteres es obligatorio antes de llamar a Gemini.
  const huge = await run(() => scrapeResponse("a".repeat(9_000)));
  check(
    "contenido de 9.000 caracteres: recortado a 7.000",
    huge.result !== null && huge.result.length === FIRECRAWL_MAX_CHARS,
    `longitud=${huge.result?.length ?? 0}`
  );

  const messy = await run(() => scrapeResponse("  Línea uno\n\n   Línea   dos  "));
  check(
    "contenido con saltos y espacios: normalizado",
    messy.result === "Línea uno Línea dos",
    JSON.stringify(messy.result)
  );

  // Respuestas inválidas del proveedor se traducen a null sin romper la ruta.
  const unsuccessful = await run(() => scrapeResponse("ignorado", false));
  check(
    "success:false: null y un solo intento",
    unsuccessful.result === null && unsuccessful.calls.length === 1,
    `peticiones=${unsuccessful.calls.length}, resultado=${JSON.stringify(unsuccessful.result)}`
  );

  const emptyMarkdown = await run(() => scrapeResponse("   "));
  check(
    "markdown vacío: null",
    emptyMarkdown.result === null && emptyMarkdown.calls.length === 1,
    `peticiones=${emptyMarkdown.calls.length}, resultado=${JSON.stringify(emptyMarkdown.result)}`
  );

  // Errores HTTP: null, sin reintento (el presupuesto de la ruta no lo permite) y con rastro.
  const unauthorized = await run(() => statusResponse(401));
  check(
    "HTTP 401: null, un intento y log",
    unauthorized.result === null &&
      unauthorized.calls.length === 1 &&
      unauthorized.logs.some((line) => line.includes("401")),
    `peticiones=${unauthorized.calls.length}, logs=${unauthorized.logs.join(" / ")}`
  );

  const unavailable = await run(() => statusResponse(503));
  check(
    "HTTP 503: null y un intento",
    unavailable.result === null && unavailable.calls.length === 1,
    `peticiones=${unavailable.calls.length}, resultado=${JSON.stringify(unavailable.result)}`
  );

  // Timeout real: 10 s, sin reintento y con la causa registrada.
  if (!process.argv.includes("--no-timeout")) {
    process.env.FIRECRAWL_API_KEY = "test-key";
    const aborts: number[] = [];
    const hangingUrls: string[] = [];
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
    const timedOut = await scrapeOfficialUrl(SAMPLE_URL);
    const elapsedMs = Date.now() - startedAt;
    check(
      "timeout: null tras un solo intento",
      timedOut === null && aborts.length === 1 && hangingUrls.length === 1,
      `abortos=${aborts.length}, peticiones=${hangingUrls.length}`
    );
    check(
      "timeout: ~10 s",
      elapsedMs >= 9_000 && elapsedMs <= 13_000,
      `${Math.round(elapsedMs / 1000)} s`
    );
    check(
      "timeout: causa registrada",
      logs.some((line) => line.includes("timeout de 10s")),
      logs.join(" / ")
    );
  } else {
    console.log("SKIP timeout | omitido con --no-timeout");
  }

  // Contrato auxiliar: sin llave configurada el módulo lo informa.
  delete process.env.FIRECRAWL_API_KEY;
  check("isFirecrawlConfigured sin llave", isFirecrawlConfigured() === false, "false");
  process.env.FIRECRAWL_API_KEY = "test-key";
  check("isFirecrawlConfigured con llave", isFirecrawlConfigured() === true, "true");
  check(
    "truncateOfficialContent corta en el límite",
    truncateOfficialContent("b".repeat(FIRECRAWL_MAX_CHARS + 500)).length ===
      FIRECRAWL_MAX_CHARS,
    `límite=${FIRECRAWL_MAX_CHARS}`
  );

  globalThis.fetch = originalFetch;
  console.error = originalConsoleError;
  console.log(
    `\n${failures === 0 ? "GREEN" : "RED"}: ${checks - failures}/${checks} comprobaciones`
  );
  process.exit(failures === 0 ? 0 : 1);
}

void main();
