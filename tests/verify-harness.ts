/**
 * Utilidades compartidas por las verificaciones ejecutables (`tests/verify-*.ts`).
 *
 * Reemplazan `fetch` por dobles y capturan logs, sin red ni llaves reales. Se
 * extrajeron para no duplicar el mismo arnés en cada verificación (Sonar mide
 * duplicación sobre código nuevo).
 */

export interface Call {
  url: string;
  init: RequestInit;
}

export function requestUrl(input: RequestInfo | URL): string {
  if (typeof input === "string") return input;
  if (input instanceof URL) return input.href;
  return input.url;
}

/** Sustituye `fetch` por una respuesta fija y devuelve las llamadas registradas. */
export function stubFetch(handler: () => Response): Call[] {
  const calls: Call[] = [];
  globalThis.fetch = ((input: RequestInfo | URL, init?: RequestInit) => {
    calls.push({ url: requestUrl(input), init: init ?? {} });
    return Promise.resolve(handler());
  }) as unknown as typeof fetch;
  return calls;
}

/** Captura `console.error` para poder afirmar qué causa quedó registrada. */
export function captureErrors(): string[] {
  const logs: string[] = [];
  console.error = (...args: unknown[]) => {
    logs.push(args.map(String).join(" "));
  };
  return logs;
}

export interface HangingFetch {
  aborts: number[];
  urls: string[];
}

/**
 * Sustituye `fetch` por una promesa que solo se rechaza cuando la señal aborta;
 * registra cada aborto y cada URL pedida para probar timeouts de verdad.
 */
export function stubHangingFetch(): HangingFetch {
  const aborts: number[] = [];
  const urls: string[] = [];
  globalThis.fetch = ((input: RequestInfo | URL, init?: RequestInit) => {
    urls.push(requestUrl(input));
    return new Promise<Response>((_resolve, reject) => {
      init?.signal?.addEventListener("abort", () => {
        aborts.push(1);
        reject(new Error("aborted"));
      });
    });
  }) as unknown as typeof fetch;
  return { aborts, urls };
}
