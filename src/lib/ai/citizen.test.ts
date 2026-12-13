import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { sanitizeCitizenReply } from "@/lib/ai/citizen";

describe("sanitizeCitizenReply", () => {
  it("elimina acotaciones escénicas entre corchetes y conserva solo el diálogo", () => {
    const raw =
      "[Lenguaje no verbal: Golpe suave con los nudillos sobre el mesón y mirada incrédula] ¿De qué me está hablando, sumercé? Yo le estoy hablando seriamente.";
    assert.equal(
      sanitizeCitizenReply(raw),
      "¿De qué me está hablando, sumercé? Yo le estoy hablando seriamente."
    );
  });

  it("elimina acotaciones de gestos entre paréntesis sin borrar aclaraciones normales", () => {
    const raw =
      "(suspiro hondo y cruza los brazos) Por favor revise mi solicitud (radicado 2026) con calma.";
    assert.equal(
      sanitizeCitizenReply(raw),
      "Por favor revise mi solicitud (radicado 2026) con calma."
    );
  });
});
