import {
  MAX_CITIZEN_REPLY_WORDS,
  capReplyWords,
  generateCitizenTurn,
  sanitizeCitizenReply,
} from "../src/lib/ai/citizen";
import type { TranscriptTurn } from "../src/lib/schemas";
import { stubFetch } from "./verify-harness";

const originalFetch = globalThis.fetch;

let checks = 0;
let failures = 0;

function check(name: string, condition: boolean, detail: string): void {
  checks += 1;
  if (!condition) failures += 1;
  console.log(`${condition ? "PASS" : "FAIL"} ${name} | ${detail}`);
}

function wordCount(text: string): number {
  return text.split(/\s+/).filter(Boolean).length;
}

function geminiReply(payload: unknown): Response {
  return new Response(
    JSON.stringify({
      candidates: [
        { content: { parts: [{ text: JSON.stringify(payload) }] } },
      ],
    }),
    { status: 200 }
  );
}

function transcriptWithServerTurns(serverTurns: number): TranscriptTurn[] {
  const turns: TranscriptTurn[] = [{ role: "citizen", text: "Buenos días." }];
  for (let index = 0; index < serverTurns; index += 1) {
    turns.push(
      { role: "server", text: `Turno del servidor ${index + 1}.` },
      { role: "citizen", text: "Sigo sin entender." }
    );
  }
  return turns;
}

function citizenParams(serverTurns: number) {
  return {
    entityName: "Secretaría de Hábitat",
    tramiteContext: "Subsidio de arrendamiento solidario",
    citizenPersona: "Ciudadana bogotana de 42 años, tres hijos, sin empleo formal",
    transcript: transcriptWithServerTurns(serverTurns),
  };
}

async function main(): Promise<void> {
  check(
    "quita negritas, cursivas y código",
    sanitizeCitizenReply("**Hola** _señor_ `por favor`") === "Hola señor por favor",
    JSON.stringify(sanitizeCitizenReply("**Hola** _señor_ `por favor`"))
  );

  check(
    "quita emojis",
    sanitizeCitizenReply("No entiendo nada 😠🙏 y me urge") === "No entiendo nada y me urge",
    JSON.stringify(sanitizeCitizenReply("No entiendo nada 😠🙏 y me urge"))
  );

  check(
    "conserva el texto de un enlace",
    sanitizeCitizenReply("Mire [la guía](https://bogota.gov.co/guia)") === "Mire la guía",
    JSON.stringify(sanitizeCitizenReply("Mire [la guía](https://bogota.gov.co/guia)"))
  );

  check(
    "quita encabezados y viñetas",
    sanitizeCitizenReply("# Título\n- uno\n- dos") === "Título uno dos",
    JSON.stringify(sanitizeCitizenReply("# Título\n- uno\n- dos"))
  );

  check(
    "normaliza saltos de línea y espacios",
    sanitizeCitizenReply("  Primero\n\n   segundo  ") === "Primero segundo",
    JSON.stringify(sanitizeCitizenReply("  Primero\n\n   segundo  "))
  );

  const longReply = Array.from({ length: 80 }, (_, index) => `palabra${index}`).join(" ");
  const capped = capReplyWords(longReply);
  check(
    "recorta una respuesta larga al tope",
    wordCount(capped) === MAX_CITIZEN_REPLY_WORDS,
    `palabras=${wordCount(capped)}, tope=${MAX_CITIZEN_REPLY_WORDS}`
  );
  check(
    "no parte palabras al recortar",
    capped.split(" ").every((word) => /^palabra\d+$/.test(word)),
    capped.split(" ").slice(-2).join(" ")
  );

  check(
    "deja intacta una respuesta corta",
    capReplyWords("Hola, buenas tardes.") === "Hola, buenas tardes.",
    JSON.stringify(capReplyWords("Hola, buenas tardes."))
  );

  const sentences = "Uno dos tres cuatro. ".repeat(6).trim();
  const cappedBySentence = capReplyWords(sentences, 20);
  check(
    "corta en un fin de frase cuando hay margen",
    wordCount(cappedBySentence) <= 20 &&
      /[.!?]$/.test(cappedBySentence) &&
      wordCount(cappedBySentence) >= 16,
    `palabras=${wordCount(cappedBySentence)}, texto=${JSON.stringify(cappedBySentence)}`
  );

  process.env.GEMINI_API_KEY = "test-key";

  stubFetch(() =>
    geminiReply({
      reply: `**No** entiendo 😠 nada ${longReply}`,
      emotionLevel: "high",
      shouldWrapUp: true,
    })
  );
  const early = await generateCitizenTurn(citizenParams(1));
  check(
    "turno 1: no cierra aunque el modelo lo pida",
    early !== null && early.shouldWrapUp === false,
    `shouldWrapUp=${String(early?.shouldWrapUp)}`
  );
  check(
    "turno 1: respuesta saneada y acotada",
    early !== null &&
      !early.reply.includes("**") &&
      !early.reply.includes("😠") &&
      wordCount(early.reply) <= MAX_CITIZEN_REPLY_WORDS,
    `palabras=${early ? wordCount(early.reply) : 0}`
  );

  stubFetch(() =>
    geminiReply({
      reply: "Ya entendí, muchas gracias por explicarme.",
      emotionLevel: "low",
      shouldWrapUp: true,
    })
  );
  const late = await generateCitizenTurn(citizenParams(3));
  check(
    "turno 3: respeta el cierre del modelo",
    late !== null && late.shouldWrapUp === true,
    `shouldWrapUp=${String(late?.shouldWrapUp)}`
  );

  stubFetch(() =>
    geminiReply({ reply: "😠😠😠", emotionLevel: "high", shouldWrapUp: false })
  );
  const emptyReply = await generateCitizenTurn(citizenParams(1));
  check(
    "respuesta sin texto útil devuelve null",
    emptyReply === null,
    JSON.stringify(emptyReply)
  );

  delete process.env.GEMINI_API_KEY;
  const withoutKey = await generateCitizenTurn(citizenParams(1));
  check(
    "sin GEMINI_API_KEY devuelve null",
    withoutKey === null,
    JSON.stringify(withoutKey)
  );

  process.env.GEMINI_API_KEY = "test-key";
  const calls = stubFetch(() =>
    geminiReply({
      reply: "Gracias por explicarme con calma y mostrarme la guía.",
      emotionLevel: "low",
      shouldWrapUp: false,
    })
  );
  const withNonVerbal = await generateCitizenTurn({
    entityName: "Red CADE",
    tramiteContext: "Consulta de requisitos",
    citizenPersona: "Ciudadana preocupada",
    transcript: [
      { role: "citizen", text: "Buenos días, no entiendo qué traer." },
      {
        role: "server",
        text: "Con mucho gusto le muestro el paso aquí.",
        nonVerbalAction: "point_steps_written_guide",
        emotionalPauseUsed: true,
      },
    ],
  });
  const capturedPrompt =
    typeof calls[0]?.init.body === "string" ? calls[0].init.body : "";
  check(
    "propaga nonVerbalAction y pausa emocional al prompt del ciudadano",
    withNonVerbal !== null &&
      capturedPrompt.includes("Lenguaje no verbal") &&
      capturedPrompt.includes("Protocolo de pausa/regulación emocional"),
    `emotionLevel=${String(withNonVerbal?.emotionLevel)}`
  );
  delete process.env.GEMINI_API_KEY;

  globalThis.fetch = originalFetch;
  console.log(
    `\n${failures === 0 ? "GREEN" : "RED"}: ${checks - failures}/${checks} comprobaciones`
  );
  process.exit(failures === 0 ? 0 : 1);
}

void main();
