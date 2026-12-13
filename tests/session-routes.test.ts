/**
 * Cobertura de rutas de sesión (#82): los branches que dependen de la cookie y que por
 * eso quedaron fuera de `tests/api-routes.test.ts`.
 *
 * Mecanismo elegido: `setSessionCookieStore` de `src/lib/auth/session.ts` sustituye el
 * acceso a `cookies()` de next/headers por un almacén en memoria. Se prefirió al mock de
 * módulo (`t.mock.module`), que es experimental y depende del loader de tsx. Producción
 * conserva el acceso real: con `null` el seam vuelve a `cookies()`.
 *
 * PostgreSQL también es falso: se inyecta un pool en `globalThis.__confiaPgPool`, el seam
 * que ya usa `src/lib/db.ts`, y `DATABASE_URL` apunta a un host que nunca se contacta.
 */
import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it } from "node:test";

import { POST as changePasswordPost } from "@/app/api/auth/change-password/route";
import { POST as loginPost } from "@/app/api/auth/login/route";
import { POST as logoutPost } from "@/app/api/auth/logout/route";
import { GET as meGet } from "@/app/api/auth/me/route";
import { POST as chatPost } from "@/app/api/chat/route";
import { GET as dashboardGet } from "@/app/api/dashboard/route";
import { POST as evaluatePost } from "@/app/api/evaluate/route";
import { POST as ttsPost } from "@/app/api/voice/tts/route";
import { SESSION_DURATION_SECONDS, signSessionToken } from "@/lib/auth/jwt";
import { hashDocument, hashPassword, verifyPassword } from "@/lib/auth/password";
import {
  SESSION_COOKIE,
  setSessionCookieStore,
  type SessionCookieOptions,
} from "@/lib/auth/session";
import { jsonRequest, readJson } from "./helpers/http";

const SECRET = "secreto-de-prueba-con-mas-de-32-caracteres";
const DOCUMENT = "10203040";
const PASSWORD = "clave-inicial-de-prueba";
const NEW_PASSWORD = "clave-nueva-de-prueba";
const USER_ID = "3f2504e0-4f89-41d3-9a0c-0305e82c3301";

const MANAGED_ENV = ["DATABASE_URL", "JWT_SECRET", "AUTH_PEPPER"] as const;

interface UserRow {
  id: string;
  document_hash: string;
  password_hash: string;
  display_alias: string;
  entity_id: string | null;
  entity_name: string | null;
  role: "server" | "entity_lead" | "admin";
  must_change_password: boolean;
}

interface CookieWrite {
  name: string;
  value: string;
  options: SessionCookieOptions;
}

async function buildUser(overrides: Partial<UserRow> = {}): Promise<UserRow> {
  return {
    id: USER_ID,
    document_hash: hashDocument(DOCUMENT, SECRET),
    password_hash: await hashPassword(PASSWORD),
    display_alias: "Servidor CADE Suba",
    entity_id: null,
    entity_name: null,
    role: "server",
    must_change_password: true,
    ...overrides,
  };
}

/** Pool falso: responde a las tres consultas que usan las rutas de sesión. */
function createFakePool(initial: UserRow[]) {
  const users = [...initial];
  const updates: { id: string; passwordHash: string }[] = [];

  const pool = {
    async query(text: string, params: unknown[] = []) {
      if (text.includes("u.document_hash = $1")) {
        return { rows: users.filter((user) => user.document_hash === params[0]) };
      }
      if (text.includes("FROM users u") && text.includes("WHERE u.id = $1")) {
        return { rows: users.filter((user) => user.id === params[0]) };
      }
      if (text.includes("UPDATE users")) {
        const id = String(params[0]);
        const passwordHash = String(params[1]);
        updates.push({ id, passwordHash });
        const user = users.find((item) => item.id === id);
        if (user) {
          user.password_hash = passwordHash;
          user.must_change_password = false;
        }
        return { rows: [] };
      }
      throw new Error(`consulta inesperada en el pool falso: ${text}`);
    },
  };

  return { pool, users, updates };
}

function createCookieJar() {
  const store = new Map<string, string>();
  const writes: CookieWrite[] = [];

  return {
    writes,
    token() {
      return store.get(SESSION_COOKIE);
    },
    access: {
      get(name: string) {
        const value = store.get(name);
        return value === undefined ? undefined : { value };
      },
      set(name: string, value: string, options: SessionCookieOptions) {
        writes.push({ name, value, options });
        store.set(name, value);
      },
    },
  };
}

type FakePool = ReturnType<typeof createFakePool>;
type CookieJar = ReturnType<typeof createCookieJar>;

describe("rutas de sesión", () => {
  let fake: FakePool;
  let jar: CookieJar;
  const savedEnv = new Map<string, string | undefined>();

  beforeEach(async () => {
    for (const key of MANAGED_ENV) {
      savedEnv.set(key, process.env[key]);
    }
    process.env.JWT_SECRET = SECRET;
    process.env.AUTH_PEPPER = SECRET;
    process.env.DATABASE_URL = "postgres://test:test@db-inexistente:5432/confia_test";

    fake = createFakePool([await buildUser()]);
    (globalThis as unknown as { __confiaPgPool?: unknown }).__confiaPgPool = fake.pool;

    jar = createCookieJar();
    setSessionCookieStore(async () => jar.access);
  });

  afterEach(() => {
    setSessionCookieStore(null);
    delete (globalThis as unknown as { __confiaPgPool?: unknown }).__confiaPgPool;
    for (const key of MANAGED_ENV) {
      const value = savedEnv.get(key);
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  });

  /** Login real por la ruta pública: deja la cookie de sesión en el jar. */
  async function signIn(password = PASSWORD) {
    return loginPost(
      jsonRequest("/api/auth/login", { document: DOCUMENT, password })
    );
  }

  /** Precarga una cookie de sesión sin pasar por el login. */
  function seedSessionCookie(token: string) {
    jar.access.set(SESSION_COOKIE, token, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      secure: false,
      maxAge: SESSION_DURATION_SECONDS,
    });
  }

  describe("POST /api/auth/login (S2)", () => {
    it("responde 200, setea la cookie con atributos seguros y abre sesión real", async () => {
      const res = await signIn();

      assert.equal(res.status, 200);
      assert.equal(res.headers.get("cache-control"), "no-store");

      const body = await readJson(res);
      assert.deepEqual(Object.keys(body).sort(), [
        "displayAlias",
        "entityId",
        "entityName",
        "id",
        "mustChangePassword",
        "role",
      ]);
      assert.equal(body.id, USER_ID);
      assert.equal(body.role, "server");
      assert.equal(body.mustChangePassword, true);

      const write = jar.writes.at(-1);
      assert.ok(write, "el login exitoso debe escribir la cookie de sesión");
      assert.equal(write.name, SESSION_COOKIE);
      assert.equal(write.options.httpOnly, true, "sin HttpOnly la sesión queda expuesta a JS");
      assert.equal(write.options.sameSite, "lax");
      assert.equal(write.options.path, "/");
      assert.equal(write.options.maxAge, SESSION_DURATION_SECONDS);
      // `secure` se fija al importar el módulo según NODE_ENV; en test no es producción.
      assert.equal(write.options.secure, false);
      assert.ok(write.value.length > 40, "la cookie debe llevar el JWT, no un valor vacío");

      // Efecto observable real: el token emitido sirve en /me.
      const me = await meGet();
      assert.equal(me.status, 200);
      assert.equal((await readJson(me)).id, USER_ID);
    });

    it("responde el mismo 401 para usuario inexistente y para contraseña incorrecta", async () => {
      const wrongPassword = await signIn("clave-equivocada");
      const unknownUser = await loginPost(
        jsonRequest("/api/auth/login", { document: "9999999999", password: PASSWORD })
      );

      assert.equal(wrongPassword.status, 401);
      assert.equal(unknownUser.status, 401);

      const wrongBody = await readJson(wrongPassword);
      const unknownBody = await readJson(unknownUser);
      assert.deepEqual(
        wrongBody,
        unknownBody,
        "el mensaje no debe revelar si el documento existe"
      );
      assert.equal(wrongBody.error, "Documento o contraseña incorrectos.");
      assert.equal(jar.writes.length, 0, "un login fallido no debe emitir cookie");
    });
  });

  describe("GET /api/auth/me (S3)", () => {
    it("responde 401 sin cookie", async () => {
      const res = await meGet();

      assert.equal(res.status, 401);
      assert.equal((await readJson(res)).error, "No hay sesión activa.");
    });

    it("responde 401 con token inválido compartiendo mensaje con 'sin sesión'", async () => {
      // Contrato de #82: `readSessionClaims` devuelve null tanto si falta la cookie como si el
      // token no verifica, así que ambos casos comparten mensaje. Es deliberado: distinguir
      // "token corrupto" de "sin sesión" no le aporta nada al cliente y filtraría información.
      seedSessionCookie("token-que-no-verifica");

      const res = await meGet();

      assert.equal(res.status, 401);
      assert.equal((await readJson(res)).error, "No hay sesión activa.");
    });

    it("responde 401 cuando el token es válido pero apunta a un id que no es UUID", async () => {
      // `findUserById` filtra ids no-UUID sin consultar la base, así que la sesión deja de
      // ser válida con un mensaje distinto al de 'sin sesión'.
      const token = await signSessionToken(
        {
          userId: "no-es-un-uuid",
          role: "server",
          entityId: null,
          mustChangePassword: false,
        },
        new TextEncoder().encode(SECRET)
      );
      seedSessionCookie(token);

      const res = await meGet();

      assert.equal(res.status, 401);
      assert.equal((await readJson(res)).error, "La sesión ya no es válida.");
      assert.equal(fake.updates.length, 0);
    });

    it("responde 401 con sesión válida de un usuario que ya no existe", async () => {
      assert.equal((await signIn()).status, 200);
      fake.users.length = 0;

      const res = await meGet();

      assert.equal(res.status, 401);
      assert.equal((await readJson(res)).error, "La sesión ya no es válida.");
    });

    it("responde 200 con el usuario de la cookie", async () => {
      assert.equal((await signIn()).status, 200);

      const res = await meGet();

      assert.equal(res.status, 200);
      assert.deepEqual(await readJson(res), {
        id: USER_ID,
        displayAlias: "Servidor CADE Suba",
        entityId: null,
        entityName: null,
        role: "server",
        mustChangePassword: true,
      });
    });
  });

  describe("POST /api/auth/logout (S4)", () => {
    it("borra la cookie con Max-Age=0 y responde ok", async () => {
      assert.equal((await signIn()).status, 200);
      const writesBefore = jar.writes.length;

      const res = await logoutPost();

      assert.equal(res.status, 200);
      assert.deepEqual(await readJson(res), { ok: true });

      const write = jar.writes.at(-1);
      assert.ok(write);
      assert.equal(jar.writes.length, writesBefore + 1);
      assert.equal(write.name, SESSION_COOKIE);
      assert.equal(write.value, "");
      assert.equal(write.options.maxAge, 0, "sin Max-Age=0 el navegador conserva la sesión");
      assert.equal(write.options.httpOnly, true);

      // Efecto observable: la sesión deja de servir.
      assert.equal((await meGet()).status, 401);
    });

    it("responde 200 y borra la cookie aunque no hubiera sesión", async () => {
      const res = await logoutPost();

      assert.equal(res.status, 200);
      assert.deepEqual(await readJson(res), { ok: true });

      const write = jar.writes.at(-1);
      assert.ok(write, "logout siempre escribe el borrado");
      assert.equal(write.name, SESSION_COOKIE);
      assert.equal(write.value, "");
      assert.equal(write.options.maxAge, 0);
    });
  });

  describe("POST /api/auth/change-password (S5)", () => {
    function changePassword(currentPassword: string, newPassword: string): Request {
      return jsonRequest("/api/auth/change-password", {
        currentPassword,
        newPassword,
      });
    }

    it("responde 401 sin sesión", async () => {
      const res = await changePasswordPost(changePassword(PASSWORD, NEW_PASSWORD));

      assert.equal(res.status, 401);
      assert.equal((await readJson(res)).error, "Necesitas una sesión activa.");
    });

    it("responde 401 cuando la contraseña actual no coincide", async () => {
      assert.equal((await signIn()).status, 200);
      const writesBefore = jar.writes.length;

      const res = await changePasswordPost(
        changePassword("clave-que-no-es", NEW_PASSWORD)
      );

      assert.equal(res.status, 401);
      assert.equal((await readJson(res)).error, "La contraseña actual no coincide.");
      assert.equal(fake.updates.length, 0, "una actualización rechazada no debe escribir en la base");
      assert.equal(
        jar.writes.length,
        writesBefore,
        "un rechazo no debe renovar ni emitir cookie"
      );
    });

    it("responde 400 cuando la nueva es igual a la actual", async () => {
      assert.equal((await signIn()).status, 200);
      const writesBefore = jar.writes.length;

      const res = await changePasswordPost(changePassword(PASSWORD, PASSWORD));

      assert.equal(res.status, 400);
      assert.equal(
        (await readJson(res)).error,
        "La contraseña nueva debe ser distinta de la actual."
      );
      assert.equal(fake.updates.length, 0);
      assert.equal(jar.writes.length, writesBefore);
    });

    it("responde 400 cuando la nueva no llega a 8 caracteres", async () => {
      assert.equal((await signIn()).status, 200);
      const writesBefore = jar.writes.length;

      const res = await changePasswordPost(changePassword(PASSWORD, "corta"));

      assert.equal(res.status, 400);
      assert.equal(
        (await readJson(res)).error,
        "La contraseña nueva debe tener al menos 8 caracteres."
      );
      assert.equal(fake.updates.length, 0);
      assert.equal(jar.writes.length, writesBefore);
    });

    it("acepta la contraseña nueva en el límite exacto de 8 caracteres", async () => {
      assert.equal((await signIn()).status, 200);

      const res = await changePasswordPost(changePassword(PASSWORD, "abcd1234"));

      assert.equal(res.status, 200);
      assert.deepEqual(await readJson(res), { ok: true, mustChangePassword: false });
      assert.equal(fake.updates.length, 1);
    });

    it("responde 401 cuando la sesión apunta a un usuario que ya no existe", async () => {
      assert.equal((await signIn()).status, 200);
      fake.users.length = 0;

      const res = await changePasswordPost(changePassword(PASSWORD, NEW_PASSWORD));

      assert.equal(res.status, 401);
      assert.equal((await readJson(res)).error, "La sesión ya no es válida.");
    });

    it("actualiza la contraseña, baja mustChangePassword y renueva la cookie", async () => {
      assert.equal((await signIn()).status, 200);

      const res = await changePasswordPost(changePassword(PASSWORD, NEW_PASSWORD));

      assert.equal(res.status, 200);
      assert.deepEqual(await readJson(res), { ok: true, mustChangePassword: false });

      assert.equal(fake.updates.length, 1, "debe escribir el nuevo hash una sola vez");
      const update = fake.updates[0];
      assert.ok(update);
      assert.equal(update.id, USER_ID);
      assert.equal(
        await verifyPassword(NEW_PASSWORD, update.passwordHash),
        true,
        "se guarda el hash de la contraseña nueva, nunca texto plano"
      );
      assert.equal(
        await verifyPassword(PASSWORD, update.passwordHash),
        false,
        "la contraseña anterior deja de servir"
      );

      const write = jar.writes.at(-1);
      assert.ok(write, "cambiar la contraseña renueva la cookie de sesión");
      assert.equal(write.name, SESSION_COOKIE);
      assert.equal(write.value.length > 40, true, "la cookie renovada lleva un JWT, no un valor vacío");
      assert.deepEqual(write.options, {
        httpOnly: true,
        sameSite: "lax",
        path: "/",
        secure: false,
        maxAge: SESSION_DURATION_SECONDS,
      });

      const me = await meGet();
      assert.equal(me.status, 200);
      assert.equal((await readJson(me)).mustChangePassword, false);
    });
  });

  describe("GET /api/dashboard (S6)", () => {
    it("responde 401 sin sesión activa cuando auth está configurada", async () => {
      const res = await dashboardGet();
      assert.equal(res.status, 401);
      assert.equal((await readJson(res)).error, "Necesitas una sesión activa.");
    });

    it("responde 403 cuando la sesión pertenece a un servidor público", async () => {
      assert.equal((await signIn()).status, 200);

      const res = await dashboardGet();
      assert.equal(res.status, 403);
      assert.equal((await readJson(res)).error, "Tu rol no permite esta acción.");
    });
  });

  describe("Rutas de práctica e IA requieren sesión activa (S7)", () => {
    it("POST /api/chat, POST /api/evaluate y POST /api/voice/tts responden 401 sin cookie", async () => {
      const chatRes = await chatPost(
        jsonRequest("/api/chat", {
          entityId: "e1",
          scenarioId: "s1",
          transcript: [{ role: "server", text: "Buenos días" }],
        })
      );
      assert.equal(chatRes.status, 401);

      const evalRes = await evaluatePost(
        jsonRequest("/api/evaluate", {
          entityId: "e1",
          scenarioId: "s1",
          serverName: "Alias prueba",
          transcript: [
            { role: "citizen", text: "Hola" },
            { role: "server", text: "Buenos días" },
          ],
        })
      );
      assert.equal(evalRes.status, 401);

      const ttsRes = await ttsPost(
        jsonRequest("/api/voice/tts", { text: "Buenos días." })
      );
      assert.equal(ttsRes.status, 401);
    });
  });
});
