import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  generateTemporaryPassword,
  hashDocument,
  hashPassword,
  isValidDocument,
  verifyPassword,
} from "./password";

const TEMPORARY_PASSWORD_PATTERN = /^[a-km-zA-HJ-NP-Z2-9]{14}$/;

describe("isValidDocument", () => {
  it("acepta entre 6 y 10 dígitos", () => {
    assert.equal(isValidDocument("123456"), true);
    assert.equal(isValidDocument("1234567890"), true);
  });

  it("rechaza longitudes fuera del rango", () => {
    assert.equal(isValidDocument("12345"), false);
    assert.equal(isValidDocument("12345678901"), false);
    assert.equal(isValidDocument(""), false);
  });

  it("rechaza cualquier cosa que no sea numérica", () => {
    assert.equal(isValidDocument("12345a"), false);
    assert.equal(isValidDocument("123 456"), false);
    assert.equal(isValidDocument("1234567890"), true);
  });
});

describe("hashDocument", () => {
  it("es determinista con el mismo pepper", () => {
    const first = hashDocument("10203040", "pepper-de-prueba");
    const second = hashDocument("10203040", "pepper-de-prueba");
    assert.equal(first, second);
    assert.equal(first.length, 64);
  });

  it("cambia con otro pepper", () => {
    const first = hashDocument("10203040", "pepper-uno");
    const second = hashDocument("10203040", "pepper-dos");
    assert.notEqual(first, second);
  });

  it("nunca contiene el documento en claro", () => {
    const document = "10203040";
    assert.equal(hashDocument(document, "pepper-de-prueba").includes(document), false);
  });
});

describe("hashPassword y verifyPassword", () => {
  it("verifica la contraseña correcta", async () => {
    const stored = await hashPassword("Contrasena-123");
    assert.equal(await verifyPassword("Contrasena-123", stored), true);
  });

  it("rechaza la contraseña incorrecta", async () => {
    const stored = await hashPassword("Contrasena-123");
    assert.equal(await verifyPassword("Contrasena-124", stored), false);
  });

  it("usa sal: dos hashes de la misma contraseña difieren", async () => {
    const first = await hashPassword("Contrasena-123");
    const second = await hashPassword("Contrasena-123");
    assert.notEqual(first, second);
    assert.equal(first.startsWith("scrypt:"), true);
    assert.equal(first.includes("Contrasena-123"), false);
  });

  it("rechaza hashes mal formados sin lanzar", async () => {
    assert.equal(await verifyPassword("x", ""), false);
    assert.equal(await verifyPassword("x", "texto-plano"), false);
    assert.equal(await verifyPassword("x", "scrypt:solo-sal"), false);
    assert.equal(await verifyPassword("x", "bcrypt:aaaa:bbbb"), false);
  });
});

describe("generateTemporaryPassword", () => {
  it("tiene 14 caracteres del alfabeto sin ambigüedades", () => {
    const password = generateTemporaryPassword();
    assert.equal(password.length, 14);
    assert.match(password, TEMPORARY_PASSWORD_PATTERN);
  });

  it("no repite la misma contraseña en llamadas seguidas", () => {
    const passwords = new Set(Array.from({ length: 20 }, () => generateTemporaryPassword()));
    assert.ok(passwords.size > 1);
  });
});
