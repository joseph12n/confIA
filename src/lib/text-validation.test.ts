import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { validateProtocolText } from "@/lib/text-validation";

describe("validateProtocolText", () => {
  it("rechaza cadenas pegadas al azar, palabras inventadas o repetición sin sentido", () => {
    const samples = [
      "testakjhsdhjasdshagjsaojjhgdshgjsdahgjdshg",
      "asdfghjkl qwertyuiop zxcvbnm jklmnop qazwsx",
      "aaaaaaaaaaa bbbbbbbbbbb ccccccccccc ddddddddddd",
      "123456 789012 345678 901234 567890 112233",
      "texto demasiado corto",
      "bata molo rupi sana leko fira nobe",
      "hola hola hola hola hola hola hola",
      "blabla qweqwe asdasd lololo tatata",
      "lorem ipsum dolor sit amet consectetur adipiscing",
    ];

    for (const sample of samples) {
      const result = validateProtocolText(sample);
      assert.equal(result.valid, false, `Debió rechazar: ${sample}`);
    }
  });

  it("acepta protocolos formales y casos libres cotidianos o creativos", () => {
    const validSamples = [
      "Para radicar solicitud de subsidio de arrendamiento solidario en Hábitat se requiere cédula y contrato vigente.",
      "Un vecino llega muy molesto porque en el CADE le pidieron otro formulario sin explicarle qué pasó con su PQRS del SISBEN.",
      "Protocolo de atención preferencial para personas mayores en ventanilla única según el Manual v3 y la Directiva 010.",
      "El sistema FT-177 prioriza trato digno, claridad sin jerga jurídica y confirmación del siguiente paso en el trámite.",
    ];

    for (const sample of validSamples) {
      const result = validateProtocolText(sample);
      assert.equal(result.valid, true, `Debió aceptar: ${sample}`);
    }
  });
});
