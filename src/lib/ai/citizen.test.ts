import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  resolveTurnQuality,
  sanitizeCitizenReply,
  sanitizeTurnCue,
} from "@/lib/ai/citizen";
import { ChatResponseSchema, MAX_SERVER_TURNS } from "@/lib/schemas";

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

describe("resolveTurnQuality y sanitizeTurnCue (#111)", () => {
  it("prioriza el turnQuality explícito y hace fallback determinista por emotionLevel", () => {
    assert.equal(resolveTurnQuality("assertive", "high"), "assertive");
    assert.equal(resolveTurnQuality(undefined, "low"), "assertive");
    assert.equal(resolveTurnQuality(undefined, "medium"), "partial");
    assert.equal(resolveTurnQuality(undefined, "high"), "friction");
  });

  it("limpia corchetes de turnCue y provee texto seguro por defecto", () => {
    assert.equal(
      sanitizeTurnCue("[calma] Respuesta clara y empática", "assertive"),
      "Respuesta clara y empática"
    );
    assert.equal(
      sanitizeTurnCue("", "friction"),
      "Tono tenso: el ciudadano se incomodó"
    );
  });

  it("ChatResponseSchema valida closureReason y citizenReview en cierre dinámico de hasta 10 turnos", () => {
    assert.equal(MAX_SERVER_TURNS, 10);
    const parsed = ChatResponseSchema.safeParse({
      reply: "Con ese trato prefiero retirarme.",
      emotionLevel: "high",
      shouldWrapUp: true,
      turnQuality: "friction",
      turnCue: "Trato agresivo: el ciudadano desistió",
      closureReason: "abandoned",
      citizenReview: "Decidí retirarme de la ventanilla por el trato hostil.",
    });
    assert.equal(parsed.success, true);
  });
});
