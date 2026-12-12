/**
 * Pruebas del identificador anónimo de participante (issue #34).
 * Ejecutar: npx tsx --test src/lib/participant.test.ts
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  PARTICIPANT_COOKIE,
  participantCookieOptions,
  readParticipantKey,
  resolveParticipant,
} from "@/lib/participant";

const UUID = "3f2b8c1e-9a4d-4e6f-8b2a-1c5d7e9f0a3b";

const requestWith = (cookie?: string) =>
  new Request("http://localhost/api/evaluate", {
    method: "POST",
    headers: cookie ? { cookie } : {},
  });

describe("readParticipantKey", () => {
  it("lee un UUID válido entre otras cookies", () => {
    assert.equal(
      readParticipantKey(`tema=claro; ${PARTICIPANT_COOKIE}=${UUID}; otra=1`),
      UUID
    );
  });

  it("normaliza a minúsculas para no duplicar participantes", () => {
    assert.equal(readParticipantKey(`${PARTICIPANT_COOKIE}=${UUID.toUpperCase()}`), UUID);
  });

  it("descarta valores que no son UUID, como una cédula", () => {
    assert.equal(readParticipantKey(`${PARTICIPANT_COOKIE}=1020304050`), null);
    assert.equal(readParticipantKey(`${PARTICIPANT_COOKIE}=seed:c01`), null);
    assert.equal(readParticipantKey(`${PARTICIPANT_COOKIE}=`), null);
  });

  it("no confunde una cookie con nombre parecido", () => {
    assert.equal(readParticipantKey(`x${PARTICIPANT_COOKIE}=${UUID}`), null);
  });

  it("devuelve null sin cabecera", () => {
    assert.equal(readParticipantKey(null), null);
    assert.equal(readParticipantKey(""), null);
  });
});

describe("resolveParticipant", () => {
  it("reutiliza la cookie existente", () => {
    assert.deepEqual(resolveParticipant(requestWith(`${PARTICIPANT_COOKIE}=${UUID}`)), {
      key: UUID,
      isNew: false,
    });
  });

  it("genera un UUID nuevo si no hay cookie o es inválida", () => {
    for (const req of [requestWith(), requestWith(`${PARTICIPANT_COOKIE}=1020304050`)]) {
      const { key, isNew } = resolveParticipant(req);
      assert.equal(isNew, true);
      assert.equal(readParticipantKey(`${PARTICIPANT_COOKIE}=${key}`), key);
    }
  });
});

describe("participantCookieOptions", () => {
  it("es httpOnly, sameSite=lax y dura un año", () => {
    const opts = participantCookieOptions();
    assert.equal(opts.httpOnly, true);
    assert.equal(opts.sameSite, "lax");
    assert.equal(opts.path, "/");
    assert.equal(opts.maxAge, 60 * 60 * 24 * 365);
  });
});
