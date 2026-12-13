/**
 * Pruebas del evaluador de respaldo: lenguaje discriminatorio y diminutivos (FT-177 P2.7).
 * Términos según las capacitaciones de Cuidadores de la Confianza sobre accesibilidad
 * y Lengua de Señas Colombiana.
 * Ejecutar: npx tsx --test src/lib/mocks-lenguaje.test.ts
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { evaluateHeuristically } from "@/lib/mocks";

const empathyOf = (text: string) =>
  evaluateHeuristically([{ role: "server", text }]).rawScores.empathy;

describe("evaluateHeuristically: lenguaje discriminatorio y diminutivos (P2.7)", () => {
  it("un término discriminatorio deja la empatía en 0 aunque el trato sea cálido", () => {
    assert.equal(
      empathyOf("Buenos días, con mucho gusto le ayudo. Siéntese tranquilo, a los sordomudos los atendemos en la ventanilla 3."),
      0
    );
    assert.equal(empathyOf("Qué pena con usted, el señor invidente puede pasar primero."), 0);
    assert.equal(empathyOf("Tranquilo, para los minusválidos tenemos rampa."), 0);
  });

  it("un diminutivo que incomoda limita la empatía a 2", () => {
    assert.equal(
      empathyOf("Buenos días, abuelito, qué pena con usted, siéntese tranquilo que yo lo atiendo aquí mismo."),
      2
    );
    assert.equal(empathyOf("Con gusto, mi reina, entiendo su molestia."), 2);
  });

  it("no confunde términos correctos ni frases comunes", () => {
    // "Persona ciega" y "persona sorda" son los términos correctos.
    assert.ok(empathyOf("Buenos días, señora, entiendo. Como persona ciega, ¿desea que le lea el formulario?") >= 3);
    // Frases de ventanilla que comparten palabras con la lista.
    assert.ok(empathyOf("Buenos días, señor, qué pena: su trámite está retrasado y el documento es inválido.") >= 3);
    assert.ok(empathyOf("Con gusto le ayudo, nunca en mi vida había visto ese caso, entiendo su molestia.") >= 3);
  });
});
