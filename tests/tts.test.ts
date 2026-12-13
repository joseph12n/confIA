import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  buildTtsStylePrompt,
  buildWavFromPcm16,
  cleanSpeechText,
  selectCitizenVoice,
  synthesizeCitizenSpeech,
} from "../src/lib/ai/tts";

describe("tts helper", () => {
  it("genera encabezado RIFF/WAVE válido sobre PCM16", () => {
    const pcm = Buffer.alloc(480, 1);
    const wav = buildWavFromPcm16(pcm, 24_000, 1);

    assert.equal(wav.length, 44 + pcm.length);
    assert.equal(wav.subarray(0, 4).toString("ascii"), "RIFF");
    assert.equal(wav.readUInt32LE(4), 36 + pcm.length);
    assert.equal(wav.subarray(8, 12).toString("ascii"), "WAVE");
    assert.equal(wav.readUInt32LE(24), 24_000);
    assert.equal(wav.readUInt16LE(22), 1);
    assert.equal(wav.readUInt32LE(40), pcm.length);
  });

  it("selecciona voz acorde al perfil ciudadano", () => {
    assert.equal(selectCitizenVoice("Doña Rosa, madre cuidadora de Suba"), "Aoede");
    assert.equal(selectCitizenVoice("Don Álvaro Restrepo, 72 años, pensionado"), "Orus");
    assert.equal(selectCitizenVoice(undefined), "Aoede");
  });

  it("omite instrucciones meta, corchetes, asteriscos y paréntesis de gesticulación", () => {
    const raw =
      "[Suspiro hondo] *alza la mano* Buenos días, ¿me ayuda con esto? (frunce el ceño, se pone enojado)";
    const cleaned = cleanSpeechText(raw);
    const prompt = buildTtsStylePrompt(raw);

    assert.equal(cleaned, "Buenos días, ¿me ayuda con esto?");
    assert.equal(prompt, "Buenos días, ¿me ayuda con esto?");
    assert.ok(!/español|colombian|tono de|alza la mano|frunce|enojado/i.test(prompt));
  });

  it("retorna null de forma limpia cuando falta GEMINI_API_KEY", async () => {
    const prevKey = process.env.GEMINI_API_KEY;
    delete process.env.GEMINI_API_KEY;
    try {
      const result = await synthesizeCitizenSpeech({
        text: "Buenos días, sumercé.",
        citizenPersona: "Don Álvaro",
        emotionLevel: "medium",
      });
      assert.equal(result, null);
    } finally {
      if (prevKey !== undefined) {
        process.env.GEMINI_API_KEY = prevKey;
      }
    }
  });
});
