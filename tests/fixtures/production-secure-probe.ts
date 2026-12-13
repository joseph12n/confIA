/** Sonda de #82 S2: atributos que session.ts pide al store con el NODE_ENV del proceso.
 *  Corre como proceso hijo para cubrir la rama de producción, que no es alcanzable
 *  dentro de la suite porque `COOKIE_BASE` se evalúa al importar el módulo. */
import {
  SESSION_COOKIE,
  clearSessionCookie,
  setSessionCookie,
  setSessionCookieStore,
  toSessionClaims,
  type SessionCookieOptions,
} from "@/lib/auth/session";

const SECRET = "sonda-secreto-con-mas-de-32-caracteres";

async function main() {
  const writes: { name: string; value: string; options: SessionCookieOptions }[] = [];

  setSessionCookieStore(async () => ({
    get: () => undefined,
    set: (name, value, options) => {
      writes.push({ name, value, options });
    },
  }));

  process.env.JWT_SECRET = SECRET;
  process.env.AUTH_PEPPER = SECRET;

  await setSessionCookie(
    toSessionClaims({
      id: "3f2504e0-4f89-41d3-9a0c-0305e82c3301",
      role: "server",
      entityId: null,
      mustChangePassword: true,
    })
  );
  await clearSessionCookie();

  process.stdout.write(JSON.stringify({ cookie: SESSION_COOKIE, writes }));
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
