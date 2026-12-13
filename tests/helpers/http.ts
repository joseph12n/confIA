/**
 * Utilidades compartidas por las suites de rutas API (#78, #82). Construyen `Request`
 * reales y leen la `Response` real de Next: nunca se afirma sobre helpers internos.
 */
import assert from "node:assert/strict";

export function jsonRequest(path: string, body: unknown): Request {
  return new Request(`http://localhost:3000${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

export function rawRequest(path: string, body: string): Request {
  return new Request(`http://localhost:3000${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body,
  });
}

export async function readJson(res: Response): Promise<Record<string, unknown>> {
  return (await res.json()) as Record<string, unknown>;
}

/** Ningún error debe filtrar stack ni detalles internos al cliente. */
export function assertNoInternalsLeak(payload: Record<string, unknown>) {
  assert.equal("stack" in payload, false, "la respuesta no debe incluir stack");
  const serialized = JSON.stringify(payload);
  assert.equal(
    /at\s+\w+\s+\(|node_modules|\.ts:\d+/.test(serialized),
    false,
    "la respuesta no debe incluir rastros internos"
  );
}
