/**
 * Pruebas unitarias de acciones no verbales y regulación emocional (#37).
 * Ejecutar: npx tsx --test src/lib/non-verbal.test.ts
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  buildHeuristicCoach,
  evaluateHeuristically,
  getMockChatResponse,
} from "@/lib/mocks";
import { NON_VERBAL_ACTIONS } from "@/lib/non-verbal";
import { formatTranscriptText } from "@/lib/prompts";
import { TranscriptTurnSchema } from "@/lib/schemas";

describe("TranscriptTurnSchema (#37)", () => {
  it("acepta turnos legacy sin campos no verbales", () => {
    const parsed = TranscriptTurnSchema.parse({
      role: "server",
      text: "Buenos días, con gusto le ayudo.",
    });
    assert.equal(parsed.nonVerbalAction, undefined);
    assert.equal(parsed.emotionalPauseUsed, undefined);
  });

  it("acepta nonVerbalAction y emotionalPauseUsed opcionales", () => {
    const parsed = TranscriptTurnSchema.parse({
      role: "server",
      text: "Tomemos asiento y revisamos su caso paso a paso.",
      nonVerbalAction: "calm_tone_offer_seat",
      emotionalPauseUsed: true,
    });
    assert.equal(parsed.nonVerbalAction, "calm_tone_offer_seat");
    assert.equal(parsed.emotionalPauseUsed, true);
  });

  it("rechaza acciones no verbales desconocidas", () => {
    assert.throws(() =>
      TranscriptTurnSchema.parse({
        role: "server",
        text: "Hola",
        nonVerbalAction: "accion_inventada",
      })
    );
  });
});

describe("formatTranscriptText (#37)", () => {
  it("incluye etiquetas de lenguaje no verbal y pausa emocional en turnos del servidor", () => {
    const formatted = formatTranscriptText([
      { role: "citizen", text: "Estoy cansado de esperar." },
      {
        role: "server",
        text: "Permítame revisarlo con calma.",
        nonVerbalAction: "open_posture_eye_contact",
        emotionalPauseUsed: true,
      },
    ]);

    assert.match(formatted, /Ciudadano: Estoy cansado de esperar\./);
    assert.match(
      formatted,
      new RegExp(
        `\\[Lenguaje no verbal: ${NON_VERBAL_ACTIONS.open_posture_eye_contact.promptCue}\\]`
      )
    );
    assert.match(
      formatted,
      /\[Protocolo de pausa\/regulación emocional aplicado\]/
    );
  });
});

describe("getMockChatResponse (#37)", () => {
  it("eleva tensión a high cuando el servidor hace gesto apresurado mirando pantalla", () => {
    const res = getMockChatResponse({
      entityId: "11111111-1111-4111-8111-111111111101",
      scenarioId: "22222222-2222-4222-8222-222222222201",
      transcript: [
        { role: "citizen", text: "Buenos días, me devolvieron mis papeles." },
        {
          role: "server",
          text: "Espere reviso aquí.",
          nonVerbalAction: "rushed_gesture_look_screen",
        },
      ],
    });
    assert.equal(res.emotionLevel, "high");
    assert.equal(res.turnQuality, "friction");
    assert.ok((res.turnCue ?? "").length > 0);
    assert.equal(res.shouldWrapUp, false);
    assert.match(res.reply.toLowerCase(), /afán|mirando/);
  });

  it("baja tensión a low cuando se aplica pausa / relevo respetuoso", () => {
    const res = getMockChatResponse({
      entityId: "11111111-1111-4111-8111-111111111101",
      scenarioId: "22222222-2222-4222-8222-222222222201",
      transcript: [
        { role: "citizen", text: "Nadie me resuelve nada." },
        {
          role: "server",
          text: "Voy a pedir apoyo a mi supervisor aquí mismo sin que pierda el turno.",
          nonVerbalAction: "respectful_handoff_pause",
          emotionalPauseUsed: true,
        },
      ],
    });
    assert.equal(res.emotionLevel, "low");
    assert.equal(res.turnQuality, "assertive");
    assert.ok((res.turnCue ?? "").length > 0);
  });
});

describe("evaluateHeuristically y buildHeuristicCoach (#37)", () => {
  it("devuelve enteros 0..4 y penaliza gesto apresurado", () => {
    const negative = evaluateHeuristically([
      { role: "citizen", text: "No entiendo el requisito." },
      {
        role: "server",
        text: "Espere reviso.",
        nonVerbalAction: "rushed_gesture_look_screen",
      },
    ]);

    for (const val of Object.values(negative.rawScores)) {
      assert.ok(Number.isInteger(val) && val >= 0 && val <= 4);
    }
    assert.ok(negative.defensiveToneProb >= 0.6);
    assert.ok(negative.rawScores.empathy <= 1);
    assert.ok(negative.rawScores.deescalation <= 1);
  });

  it("valora positivamente postura abierta, guía escrita y pausa emocional", () => {
    const positive = evaluateHeuristically([
      { role: "citizen", text: "Estoy muy molesto por la demora." },
      {
        role: "server",
        text: "Buenos días, entiendo su molestia. Aquí en este papel le muestro el paso en la ventanilla 3. ¿Le quedó claro?",
        nonVerbalAction: "point_steps_written_guide",
        emotionalPauseUsed: true,
      },
    ]);

    for (const val of Object.values(positive.rawScores)) {
      assert.ok(Number.isInteger(val) && val >= 0 && val <= 4);
    }
    assert.equal(positive.rawScores.empathy, 4);
    assert.equal(positive.rawScores.deescalation, 4);
    assert.ok(positive.defensiveToneProb < 0.6);

    const coach = buildHeuristicCoach(
      [
        {
          role: "server",
          text: "Tomemos un segundo con calma.",
          emotionalPauseUsed: true,
        },
      ],
      "Red CADE"
    );
    assert.match(coach.summary, /regulación emocional/i);
  });

  it("cierra anticipadamente con abandono en turno 1 ante agresión verbal severa", () => {
    const res = getMockChatResponse({
      entityId: "11111111-1111-4111-8111-111111111101",
      scenarioId: "22222222-2222-4222-8222-222222222201",
      transcript: [
        { role: "citizen", text: "Buenos días, necesito ayuda con mi trámite." },
        {
          role: "server",
          text: "No me importa su problema, cállese y lárguese de aquí.",
        },
      ],
    });
    assert.equal(res.shouldWrapUp, true);
    assert.equal(res.closureReason, "abandoned");
    assert.equal(res.emotionLevel, "high");
    assert.equal(res.turnQuality, "friction");
    assert.ok((res.citizenReview ?? "").length >= 5);

    const evalRes = evaluateHeuristically(
      [
        { role: "citizen", text: "Buenos días." },
        { role: "server", text: "No me importa." },
      ],
      { outcome: "abandoned", comment: res.citizenReview ?? "Trato agresivo." }
    );
    assert.ok(evalRes.rawScores.empathy <= 1);
    assert.ok(evalRes.rawScores.deescalation <= 1);
    assert.ok(evalRes.defensiveToneProb >= 0.85);
    assert.ok(evalRes.noClearRouteProb >= 0.85);
  });

  it("permite cierre resuelto en turno 2 con empatía + claridad + P2.9 y continúa en turno 5 si falta cierre", () => {
    const resolved = getMockChatResponse({
      entityId: "11111111-1111-4111-8111-111111111101",
      scenarioId: "22222222-2222-4222-8222-222222222201",
      transcript: [
        { role: "citizen", text: "No entiendo qué documento traer." },
        { role: "server", text: "Con gusto lo revisamos aquí." },
        { role: "citizen", text: "¿Y a dónde lo llevo?" },
        {
          role: "server",
          text: "Entiendo su duda, paso a ventanilla 2 con copia de cédula. ¿Le quedó claro el siguiente paso?",
        },
      ],
    });
    assert.equal(resolved.shouldWrapUp, true);
    assert.equal(resolved.closureReason, "resolved");
    assert.equal(resolved.emotionLevel, "low");
    assert.ok((resolved.citizenReview ?? "").length >= 5);

    const middleTurns = Array.from({ length: 5 }, (_, idx) => [
      { role: "citizen" as const, text: `Consulta ${idx + 1}` },
      { role: "server" as const, text: "Seguimos revisando su caso." },
    ]).flat();
    const continues = getMockChatResponse({
      entityId: "11111111-1111-4111-8111-111111111101",
      scenarioId: "22222222-2222-4222-8222-222222222201",
      transcript: middleTurns,
    });
    assert.equal(continues.shouldWrapUp, false);
  });
});
