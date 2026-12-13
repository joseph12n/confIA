import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  PAGE_ROLES,
  ROLE_HOME,
  canAccess,
  homePathForRole,
  isProtectedPath,
  resolvePostLoginPath,
  rolesForPath,
} from "./roles";

describe("matriz de acceso por rol", () => {
  it("solo el login es público y la cabina exige sesión", () => {
    assert.deepEqual(rolesForPath("/"), ["server", "entity_lead", "admin"]);
    assert.equal(rolesForPath("/login"), null);
    assert.equal(canAccess(null, "/"), false);
    assert.equal(canAccess("server", "/"), true);
    assert.equal(canAccess("entity_lead", "/"), true);
    assert.equal(canAccess("admin", "/"), true);
    assert.equal(canAccess(null, "/login"), true);
  });

  it("/entidades solo la ve el líder de entidad", () => {
    assert.deepEqual(rolesForPath("/entidades"), ["entity_lead"]);
    assert.equal(isProtectedPath("/entidades"), true);
    assert.equal(canAccess("entity_lead", "/entidades"), true);
    assert.equal(canAccess("server", "/entidades"), false);
    assert.equal(canAccess("admin", "/entidades"), false);
    assert.equal(canAccess(null, "/entidades"), false);
  });

  it("/impacto solo la ve la Alcaldía", () => {
    assert.deepEqual(rolesForPath("/impacto"), ["admin"]);
    assert.equal(canAccess("admin", "/impacto"), true);
    assert.equal(canAccess("entity_lead", "/impacto"), false);
    assert.equal(canAccess("server", "/impacto"), false);
    assert.equal(canAccess(null, "/impacto"), false);
  });

  it("cubre subrutas y barra final", () => {
    assert.deepEqual(rolesForPath("/impacto/"), ["admin"]);
    assert.deepEqual(rolesForPath("/entidades/secretaria"), ["entity_lead"]);
    assert.equal(canAccess("server", "/impacto/detalle"), false);
  });

  it("una ruta desconocida no queda protegida", () => {
    assert.equal(rolesForPath("/no-existe"), null);
    assert.equal(isProtectedPath("/no-existe"), false);
  });

  it("cada rol tiene su vista inicial y todas existen en la matriz", () => {
    for (const [role, home] of Object.entries(ROLE_HOME)) {
      assert.ok(
        Object.prototype.hasOwnProperty.call(PAGE_ROLES, home),
        `la vista ${home} de ${role} debe estar en PAGE_ROLES`
      );
      assert.equal(homePathForRole(role as never), home);
    }
    assert.equal(homePathForRole(null), "/login");
  });
});

describe("destino tras el login", () => {
  it("respeta ?next= solo si el rol puede verlo", () => {
    assert.equal(resolvePostLoginPath("admin", "/impacto"), "/impacto");
    assert.equal(resolvePostLoginPath("entity_lead", "/impacto"), "/entidades");
    assert.equal(resolvePostLoginPath("server", "/entidades"), "/");
  });

  it("conserva la query de un destino permitido", () => {
    assert.equal(
      resolvePostLoginPath("server", "/?scenario=abc"),
      "/?scenario=abc"
    );
  });

  it("rechaza destinos externos o protocol-relative (open redirect)", () => {
    assert.equal(resolvePostLoginPath("server", "https://evil.example"), "/");
    assert.equal(resolvePostLoginPath("server", "//evil.example"), "/");
    assert.equal(resolvePostLoginPath("admin", "//evil.example/impacto"), "/impacto");
  });

  it("sin ?next= cada rol va a su vista", () => {
    assert.equal(resolvePostLoginPath("server", null), "/");
    assert.equal(resolvePostLoginPath("entity_lead", null), "/entidades");
    assert.equal(resolvePostLoginPath("admin", null), "/impacto");
  });
});
