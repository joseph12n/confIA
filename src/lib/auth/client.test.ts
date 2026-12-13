import assert from "node:assert/strict";
import test from "node:test";
import {
  announceSessionChange,
  documentValidationError,
  newPasswordValidationError,
  normalizeDocument,
  roleHomePath,
  roleLabel,
} from "./client";

test("roleHomePath redirige cada rol a su entorno", () => {
  assert.equal(roleHomePath("server"), "/");
  assert.equal(roleHomePath("entity_lead"), "/entidades");
  assert.equal(roleHomePath("admin"), "/impacto");
});

test("roleLabel nombra cada rol como en el producto", () => {
  assert.equal(roleLabel("server"), "Servidor Público");
  assert.equal(roleLabel("entity_lead"), "Líder de Entidad");
  assert.equal(roleLabel("admin"), "Alcaldía de Bogotá");
});

test("normalizeDocument quita espacios internos y de borde", () => {
  assert.equal(normalizeDocument("  1020 3040 "), "10203040");
});

test("documentValidationError exige entre 6 y 10 dígitos numéricos", () => {
  assert.equal(
    documentValidationError(""),
    "Escribe tu documento de identidad."
  );
  assert.equal(
    documentValidationError("12a456"),
    "El documento solo admite números, sin puntos ni letras."
  );
  assert.equal(
    documentValidationError("12345"),
    "El documento debe tener entre 6 y 10 dígitos."
  );
  assert.equal(
    documentValidationError("12345678901"),
    "El documento debe tener entre 6 y 10 dígitos."
  );
  assert.equal(documentValidationError("123456"), null);
  assert.equal(documentValidationError("1234567890"), null);
  assert.equal(documentValidationError(" 1020 3040 "), null);
});

test("newPasswordValidationError replica las reglas del endpoint", () => {
  assert.equal(
    newPasswordValidationError("corta", "actual-segura"),
    "La contraseña nueva debe tener al menos 8 caracteres."
  );
  assert.equal(
    newPasswordValidationError("a".repeat(201), "actual-segura"),
    "La contraseña nueva no puede superar 200 caracteres."
  );
  assert.equal(
    newPasswordValidationError("actual-segura", "actual-segura"),
    "La contraseña nueva debe ser distinta de la actual."
  );
  assert.equal(newPasswordValidationError("nueva-segura", "actual-segura"), null);
});

test("announceSessionChange no falla fuera del navegador", () => {
  assert.doesNotThrow(() => announceSessionChange());
});
