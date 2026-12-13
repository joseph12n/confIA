/**
 * Atributos del cookie de sesión a nivel de `src/lib/auth/session.ts` (#82), incluidos los
 * casos que la suite de rutas no puede alcanzar:
 *
 * - La rama `secure` de producción: `COOKIE_BASE` se evalúa al importar el módulo, así que
 *   solo se observa en un proceso hijo con `NODE_ENV=production`.
 * - La escritura de la cookie en sí (nombre, valor, atributos) sin pasar por un handler.
 *
 * Complementa `tests/session-routes.test.ts`, que cubre los branches HTTP.
 */
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { afterEach, beforeEach, describe, it } from "node:test";

import { SESSION_DURATION_SECONDS } from "@/lib/auth/jwt";
import {
  SESSION_COOKIE,
  clearSessionCookie,
  readSessionClaims,
  setSessionCookie,
  setSessionCookieStore,
  toSessionClaims,
  type SessionCookieOptions,
} from "@/lib/auth/session";

const SECRET = "sonda-secreto-con-mas-de-32-caracteres";

const CLAIMS = toSessionClaims({
  id: "3f2504e0-4f89-41d3-9a0c-0305e82c3301",
  role: "server",
  entityId: null,
  mustChangePassword: true,
});

interface CookieWrite {
  name: string;
  value: string;
  options: SessionCookieOptions;
}

function installJar(seed: Record<string, string> = {}) {
  const writes: CookieWrite[] = [];
  const jar = new Map(Object.entries(seed));

  setSessionCookieStore(async () => ({
    get(name: string) {
      const value = jar.get(name);
      return value === undefined ? undefined : { value };
    },
    set(name: string, value: string, options: SessionCookieOptions) {
      writes.push({ name, value, options });
      jar.set(name, value);
    },
  }));

  return { writes, jar };
}

describe("cookie de sesión (S2)", () => {
  const saved = new Map<string, string | undefined>();

  beforeEach(() => {
    for (const key of ["JWT_SECRET", "AUTH_PEPPER"]) {
      saved.set(key, process.env[key]);
      process.env[key] = SECRET;
    }
  });

  afterEach(() => {
    setSessionCookieStore(null);
    for (const key of ["JWT_SECRET", "AUTH_PEPPER"]) {
      const value = saved.get(key);
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  });

  it("setea y borra con los atributos exactos, y la sesión borrada ya no lee claims", async () => {
    const { writes } = installJar();

    assert.equal(await setSessionCookie(CLAIMS), true);

    const created = writes.at(-1);
    assert.ok(created);
    assert.equal(created.name, SESSION_COOKIE);
    assert.ok(created.value.length > 40, "la cookie lleva el JWT firmado");
    assert.deepEqual(created.options, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      secure: false,
      maxAge: SESSION_DURATION_SECONDS,
    });

    assert.equal((await readSessionClaims())?.userId, CLAIMS.userId);

    await clearSessionCookie();

    const cleared = writes.at(-1);
    assert.ok(cleared);
    assert.equal(cleared.name, SESSION_COOKIE);
    assert.equal(cleared.value, "");
    assert.deepEqual(cleared.options, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      secure: false,
      maxAge: 0,
    });

    assert.equal(await readSessionClaims(), null, "sin cookie no hay claims");
  });

  it("devuelve null aunque haya token cuando falta configuración de auth", async () => {
    const first = installJar();
    await setSessionCookie(CLAIMS);
    const token = first.writes.at(-1)?.value;
    assert.ok(token);

    delete process.env.JWT_SECRET;

    installJar({ [SESSION_COOKIE]: token });

    assert.equal(await readSessionClaims(), null);
  });

  it("marca Secure cuando NODE_ENV es production", () => {
    // `node_modules/.bin/tsx` no es ejecutable en Windows (es un shim POSIX):
    // se invoca el CLI real con el propio node, igual en Linux y en Windows.
    const output = execFileSync(
      process.execPath,
      ["node_modules/tsx/dist/cli.mjs", "tests/fixtures/production-secure-probe.ts"],
      { env: { ...process.env, NODE_ENV: "production" }, encoding: "utf8" }
    );

    const parsed = JSON.parse(output) as { cookie: string; writes: CookieWrite[] };

    assert.equal(parsed.cookie, SESSION_COOKIE);

    const created = parsed.writes[0];
    assert.ok(created);
    assert.equal(created.options.secure, true, "en producción la cookie no puede viajar por HTTP");
    assert.equal(created.options.httpOnly, true);
    assert.equal(created.options.maxAge, SESSION_DURATION_SECONDS);

    const cleared = parsed.writes[1];
    assert.ok(cleared);
    assert.equal(cleared.value, "");
    assert.equal(cleared.options.maxAge, 0);
    assert.equal(cleared.options.secure, true);
  });
});
