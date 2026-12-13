/**
 * Pruebas de la racha de práctica en hora de Bogotá (#52, punto 3 de la revisión de #58).
 * Ejecutar: npx tsx --test src/lib/repository.test.ts
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { calendarDay, computeStreakDays } from "@/lib/repository";

// 12 de diciembre de 2026, 10:00 a. m. en Bogotá (15:00 UTC).
const NOON_BOGOTA = new Date("2026-12-12T15:00:00Z");

describe("calendarDay", () => {
  it("usa el día de Bogotá, no el de UTC", () => {
    // 9 p. m. del 12 en Bogotá ya es el 13 en UTC.
    const night = new Date("2026-12-13T02:00:00Z");
    assert.equal(calendarDay(night), "2026-12-12");
    assert.equal(calendarDay(night, "UTC"), "2026-12-13");
  });
});

describe("computeStreakDays", () => {
  it("sin prácticas, la racha es 0", () => {
    assert.equal(computeStreakDays([], NOON_BOGOTA), 0);
  });

  it("cuenta los días seguidos que terminan hoy", () => {
    assert.equal(computeStreakDays(["2026-12-12", "2026-12-11", "2026-12-10"], NOON_BOGOTA), 3);
  });

  it("si hoy aún no practicó, la racha de ayer sigue viva", () => {
    assert.equal(computeStreakDays(["2026-12-11", "2026-12-10"], NOON_BOGOTA), 2);
  });

  it("se corta si la última práctica fue antes de ayer", () => {
    assert.equal(computeStreakDays(["2026-12-10", "2026-12-09"], NOON_BOGOTA), 0);
  });

  it("un día sin práctica corta la racha", () => {
    assert.equal(computeStreakDays(["2026-12-12", "2026-12-11", "2026-12-09"], NOON_BOGOTA), 2);
  });

  it("de noche en Bogotá, 'hoy' sigue siendo el día local", () => {
    // 11:30 p. m. del 12 en Bogotá = 04:30 UTC del 13. Practicó el 11 (ayer en Bogotá):
    // la racha sigue viva. Calculada en UTC, "hoy" sería el 13 y la racha daría 0.
    const lateNight = new Date("2026-12-13T04:30:00Z");
    assert.equal(computeStreakDays(["2026-12-11"], lateNight), 1);
    assert.equal(computeStreakDays(["2026-12-11"], lateNight, "UTC"), 0);
  });

  it("cruza bien el cambio de mes y de año", () => {
    const newYear = new Date("2027-01-01T15:00:00Z");
    assert.equal(computeStreakDays(["2027-01-01", "2026-12-31", "2026-12-30"], newYear), 3);
  });
});
