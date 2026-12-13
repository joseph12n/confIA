/**
 * Pruebas E2E de autenticación y control de acceso por rol (issues #34, #52, #54).
 *
 * Usa Playwright con el Microsoft Edge ya instalado en Windows (`playwright-core`
 * no descarga navegadores). Requiere:
 *   1. `pnpm db:dev`            PostgreSQL local (o `DATABASE_URL` remota)
 *   2. `pnpm db:schema db:seed` esquema + datos
 *   3. `pnpm db:demo-users`     3 cuentas demo (documentos abajo)
 *   4. `pnpm dev`               servidor en http://127.0.0.1:3000
 *
 * Ejecución: `pnpm test:e2e` (o `BASE_URL=… pnpm test:e2e` contra otro entorno).
 * La contraseña de las cuentas demo se lee de `DEMO_USER_PASSWORD` (.env.local);
 * nunca está escrita en el código.
 */
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import path from "node:path";
import { config as loadEnv } from "dotenv";
import { chromium } from "playwright-core";

loadEnv({ path: ".env.local" });
loadEnv();

const BASE_URL = (process.env.BASE_URL ?? "http://127.0.0.1:3000").replace(/\/$/, "");
const PASSWORD = process.env.DEMO_USER_PASSWORD?.trim() ?? "";
const ARTIFACTS_DIR = path.resolve(process.env.E2E_ARTIFACTS_DIR ?? "artifacts/e2e");

if (!PASSWORD) {
  console.error(
    "Falta DEMO_USER_PASSWORD. Defínela en .env.local (ver docs/AUTH.md) antes de correr las pruebas."
  );
  process.exit(1);
}

/** Documentos demo (ficticios): no son PII real ni credenciales completas. */
const ACCOUNTS = {
  server: { document: "10203040", home: "/" },
  entity_lead: { document: "99887766", home: "/entidades" },
  admin: { document: "77665544", home: "/impacto" },
};

const results = [];

async function test(name, fn) {
  try {
    await fn();
    results.push({ name, ok: true });
    console.log(`  [OK]  ${name}`);
  } catch (error) {
    results.push({ name, ok: false, error });
    console.error(`  [FALLO] ${name}`);
    console.error(`          ${error instanceof Error ? error.message : String(error)}`);
  }
}

async function newPage(browser) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  page.on("console", (message) => {
    if (message.type() === "error") {
      console.warn(`          [consola] ${message.text()}`);
    }
  });
  return { context, page };
}

async function shot(page, name) {
  await mkdir(ARTIFACTS_DIR, { recursive: true });
  await page.screenshot({
    path: path.join(ARTIFACTS_DIR, `${name}.png`),
    fullPage: true,
  });
}

async function login(page, account, password = PASSWORD) {
  await page.goto(`${BASE_URL}/login`, { waitUntil: "domcontentloaded" });
  // Hidratar antes de escribir: los campos son controlados y la hidratación
  // reescribe su valor, así que escribir antes perdería el texto.
  await waitForHydration(page);
  await page.fill("#login-document", account.document);
  await page.fill("#login-password", password);
  await page.click('button[type="submit"]');
  await page.waitForURL((url) => new URL(url).pathname !== "/login", {
    timeout: 20_000,
  });
}

/**
 * Espera a que React hidrate el formulario. Sin esto, un clic temprano dispara
 * el envío nativo del navegador y la prueba nunca inicia sesión.
 */
async function waitForHydration(page) {
  await page.waitForFunction(
    () => {
      const form = document.querySelector("#login-document")?.closest("form");
      return Boolean(
        form && Object.keys(form).some((key) => key.startsWith("__reactProps"))
      );
    },
    undefined,
    { timeout: 20_000 }
  );
}

/**
 * Abre el menú de cuenta del header. Espera a que la página termine de cargar
 * (en `next dev` la hidratación puede atrasar el primer clic) y hace un solo
 * clic: reintentar con más clics podría volver a cerrarlo.
 */
async function openAccountMenu(page) {
  await page.waitForLoadState("networkidle");
  await page.click('button[aria-haspopup="menu"]');
  await page.waitForSelector('[role="menu"]', { timeout: 10_000 });
}

async function apiStatus(page, pathname, init) {
  return page.evaluate(
    async ({ pathname, init }) => {
      const response = await fetch(pathname, { cache: "no-store", ...init });
      let body = null;
      try {
        body = await response.json();
      } catch {
        body = null;
      }
      return { status: response.status, body };
    },
    { pathname, init }
  );
}

async function postJson(page, pathname, body) {
  return apiStatus(page, pathname, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

async function main() {
  let browser;
  try {
    browser = await chromium.launch({ channel: "msedge", headless: true });
  } catch {
    browser = await chromium.launch({ channel: "chrome", headless: true });
  }

  console.log(`E2E de autenticación por rol contra ${BASE_URL}\n`);

  // ---------------------------------------------------------------- anónimo
  {
    const { context, page } = await newPage(browser);
    await test("anónimo: la cabina / es pública y no muestra el panel personal", async () => {
      await page.goto(`${BASE_URL}/`, { waitUntil: "domcontentloaded" });
      await page.waitForSelector("text=Cabina de micro-práctica");
      assert.equal(await page.locator("#personal-progress-title").count(), 0);
      assert.equal(await page.locator("text=Iniciar sesión").count(), 1);
      await shot(page, "01-anonimo-cabina");
    });

    await test("anónimo: /api/auth/me y /api/me/progress responden 401", async () => {
      assert.equal((await apiStatus(page, "/api/auth/me")).status, 401);
      assert.equal((await apiStatus(page, "/api/me/progress")).status, 401);
    });

    await test("anónimo: /impacto redirige a /login?next=/impacto", async () => {
      await page.goto(`${BASE_URL}/impacto`, { waitUntil: "domcontentloaded" });
      await page.waitForURL(/\/login\?next=%2Fimpacto/, { timeout: 15_000 });
      await shot(page, "02-anonimo-impacto-bloqueado");
    });

    await test("anónimo: /entidades redirige a /login?next=/entidades", async () => {
      await page.goto(`${BASE_URL}/entidades`, { waitUntil: "domcontentloaded" });
      await page.waitForURL(/\/login\?next=%2Fentidades/, { timeout: 15_000 });
    });

    await test("anónimo: credenciales inválidas muestran el error del backend", async () => {
      await page.goto(`${BASE_URL}/login`, { waitUntil: "domcontentloaded" });
      await waitForHydration(page);
      await page.fill("#login-document", ACCOUNTS.server.document);
      await page.fill("#login-password", "ClaveIncorrecta!2026");
      await page.click('button[type="submit"]');
      await page.waitForSelector('form [role="alert"]');
      assert.match(
        await page.locator('form [role="alert"]').innerText(),
        /incorrectos/i
      );
      assert.equal(new URL(page.url()).pathname, "/login");
      await shot(page, "03-login-credenciales-invalidas");
    });

    await test("anónimo: documento con formato inválido se bloquea en el cliente", async () => {
      await page.fill("#login-document", "12345");
      await page.fill("#login-password", PASSWORD);
      await page.click('button[type="submit"]');
      assert.match(
        await page.locator('form [role="alert"]').innerText(),
        /entre 6 y 10 dígitos/i
      );
    });

    await test("API: documento inválido y cuerpo no-JSON responden 400", async () => {
      const short = await postJson(page, "/api/auth/login", {
        document: "12345",
        password: "x",
      });
      assert.equal(short.status, 400);
      const malformed = await page.evaluate(async () => {
        const response = await fetch("/api/auth/login", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: "no-json",
        });
        return response.status;
      });
      assert.equal(malformed, 400);
    });

    await test("demo: los 3 accesos de 1 clic entran por el backend real", async () => {
      const demo = await apiStatus(page, "/api/auth/demo-accounts");
      if (demo.status !== 200) {
        console.log("        (omitido: DEMO_ACCOUNTS no está en 1)");
        return;
      }
      assert.equal(demo.body.accounts.length, 3, "se esperan 3 cuentas demo");

      await page.goto(`${BASE_URL}/login`, { waitUntil: "domcontentloaded" });
      await page.waitForSelector('section[aria-labelledby="demo-access-title"]');
      const buttons = page.locator(
        'section[aria-labelledby="demo-access-title"] button'
      );
      assert.equal(await buttons.count(), 3);
      await shot(page, "03b-login-accesos-rapidos");

      await page
        .locator('section[aria-labelledby="demo-access-title"] button', {
          hasText: "Alcaldía",
        })
        .click();
      await page.waitForURL((url) => new URL(url).pathname === "/impacto", {
        timeout: 20_000,
      });
      const me = await apiStatus(page, "/api/auth/me");
      assert.equal(me.status, 200);
      assert.equal(me.body.role, "admin");
      await shot(page, "03c-demo-login-admin");
    });

    await context.close();
  }

  // ------------------------------------------------------- servidor público
  {
    const { context, page } = await newPage(browser);
    let progressBefore = 0;

    await test("server: inicia sesión y aterriza en la cabina con su alias", async () => {
      await login(page, ACCOUNTS.server);
      assert.equal(new URL(page.url()).pathname, "/");
      await page.waitForSelector("#personal-progress-title");
      assert.match(await page.locator("header").innerText(), /Servidor Público/i);
      assert.match(await page.locator("header").innerText(), /Camila Rojas/i);
      await shot(page, "04-server-cabina-autenticado");
    });

    await test("server: el header solo ofrece su vista (sin /entidades ni /impacto)", async () => {
      const links = await page.locator('nav[aria-label="Navegación por rol"] a').evaluateAll(
        (nodes) => nodes.map((node) => node.getAttribute("href"))
      );
      assert.deepEqual(links, ["/"]);
    });

    await test("server: /entidades y /impacto lo devuelven a la cabina", async () => {
      await page.goto(`${BASE_URL}/entidades`, { waitUntil: "domcontentloaded" });
      await page.waitForURL((url) => new URL(url).pathname === "/", { timeout: 15_000 });
      await page.goto(`${BASE_URL}/impacto`, { waitUntil: "domcontentloaded" });
      await page.waitForURL((url) => new URL(url).pathname === "/", { timeout: 15_000 });
    });

    await test("server: no puede publicar ni generar escenarios (403)", async () => {
      const entities = await apiStatus(page, "/api/entities");
      const entityId = entities.body.entities[0].id;
      const generated = await postJson(page, "/api/scenarios/generate", {
        entityId,
        sourceType: "text",
        rawText:
          "Protocolo de atención preferencial para personas mayores en ventanilla única según el Manual v3.",
      });
      assert.equal(generated.status, 403);
      const created = await postJson(page, "/api/scenarios", {
        entityId,
        title: "Intento sin permiso",
        tramiteContext: "x",
        citizenPersona: "x",
        initialMessage: "x",
        protocolPoints: ["a", "b", "c"],
        sourceUrl: null,
      });
      assert.equal(created.status, 403);
    });

    await test("server: el alias del formulario se precarga desde la sesión", async () => {
      await page.goto(`${BASE_URL}/`, { waitUntil: "domcontentloaded" });
      await page.waitForSelector("#server-alias");
      assert.equal(await page.inputValue("#server-alias"), "Camila Rojas · Red CADE");
      assert.doesNotMatch(await page.inputValue("#server-alias"), /\d{6,}/);
    });

    await test("server: practica dos turnos, evalúa y ve el reporte", async () => {
      progressBefore = (await apiStatus(page, "/api/me/progress")).body.sessions;
      await page.waitForSelector("#scenario-select option:nth-child(2)", {
        state: "attached",
      });

      for (const turn of [
        "Buenos días, entiendo su molestia. Le explico el paso a paso para recuperar sus documentos.",
        "No necesita volver mañana: hoy mismo le confirmo la ruta y el número de radicado.",
      ]) {
        await page.fill("#server-turn", turn);
        await page.click('button:has-text("Enviar")');
        await page.waitForFunction(
          () => {
            const input = document.querySelector("#server-turn");
            if (!(input instanceof HTMLInputElement) || input.value !== "") {
              return false;
            }
            // O sigue habilitado (el ciudadano ya respondió) o llegó al tope.
            return !input.disabled || input.placeholder.includes("máximo");
          },
          undefined,
          { timeout: 40_000 }
        );
        const resume = page.locator("text=Retomar atención con calma");
        if (await resume.count()) {
          await resume.first().click();
        }
      }

      await page.click('button:has-text("Finalizar y Evaluar")');
      await page.waitForSelector("text=Resultado de tu micro-práctica", {
        timeout: 60_000,
      });
      await page.waitForSelector("text=Puntaje global");
      await shot(page, "05-server-reporte");
    });

    await test("server: la práctica suma sesiones y puntos a su progreso", async () => {
      const progress = (await apiStatus(page, "/api/me/progress")).body;
      assert.equal(progress.sessions, progressBefore + 1);
      assert.ok(progress.points >= 10, `puntos inesperados: ${progress.points}`);
    });

    await test("server: cerrar sesión limpia la cookie y vuelve a la cabina", async () => {
      await page.goto(`${BASE_URL}/`, { waitUntil: "domcontentloaded" });
      await openAccountMenu(page);
      // Ya estamos en "/": esperar la recarga completa que hace el logout, no solo la URL.
      await Promise.all([
        page.waitForNavigation({ waitUntil: "load", timeout: 15_000 }),
        page.click('[role="menuitem"]:has-text("Cerrar sesión")'),
      ]);
      assert.equal(new URL(page.url()).pathname, "/");
      await page.waitForSelector("text=Iniciar sesión");
      assert.equal((await apiStatus(page, "/api/auth/me")).status, 401);
      await shot(page, "06-server-logout");
    });

    await context.close();
  }

  // --------------------------------------------------------- líder de entidad
  {
    const { context, page } = await newPage(browser);

    await test("entity_lead: aterriza en /entidades y no ve /impacto", async () => {
      await login(page, ACCOUNTS.entity_lead);
      assert.equal(new URL(page.url()).pathname, "/entidades");
      await page.waitForSelector("text=Fábrica autónoma de escenarios");
      await page.waitForSelector('nav a[href="/entidades"]');
      const links = await page.locator('nav[aria-label="Navegación por rol"] a').evaluateAll(
        (nodes) => nodes.map((node) => node.getAttribute("href"))
      );
      assert.deepEqual(links, ["/", "/entidades"]);
      await shot(page, "07-entity-lead-entidades");
    });

    await test("entity_lead: /impacto lo devuelve a /entidades", async () => {
      await page.goto(`${BASE_URL}/impacto`, { waitUntil: "domcontentloaded" });
      await page.waitForURL((url) => new URL(url).pathname === "/entidades", {
        timeout: 15_000,
      });
    });

    await test("entity_lead: el formulario queda limitado a su propia entidad", async () => {
      await page.goto(`${BASE_URL}/entidades`, { waitUntil: "domcontentloaded" });
      await page.waitForFunction(
        () => {
          const select = document.querySelector("#factory-entity");
          const options = [...document.querySelectorAll("#factory-entity option")].map(
            (node) => node.textContent?.trim()
          );
          return (
            select instanceof HTMLSelectElement &&
            select.disabled &&
            options.length === 1 &&
            options[0] === "Secretaría Distrital del Hábitat"
          );
        },
        undefined,
        { timeout: 20_000 }
      );
      const options = await page
        .locator("#factory-entity option")
        .evaluateAll((nodes) => nodes.map((node) => node.textContent?.trim()));
      assert.deepEqual(options, ["Secretaría Distrital del Hábitat"]);
      await page.waitForSelector("text=Solo puedes publicar escenarios de tu entidad.");
      await shot(page, "09-entidades-entidad-limitada");
    });

    await test("entity_lead: genera para su entidad y no para otra (scope)", async () => {
      const entities = (await apiStatus(page, "/api/entities")).body.entities;
      const own = entities.find((entity) => entity.slug === "secretaria-habitat");
      const other = entities.find((entity) => entity.slug === "red-cade");
      assert.ok(own && other, "el seed debe traer las entidades red-cade y secretaria-habitat");

      const rawText =
        "Protocolo de atención preferencial para personas mayores y verificación de requisitos en ventanilla única según el Manual v3.";
      const allowed = await postJson(page, "/api/scenarios/generate", {
        entityId: own.id,
        sourceType: "text",
        rawText,
      });
      assert.equal(allowed.status, 200, JSON.stringify(allowed.body));
      assert.equal(allowed.body.protocolPoints.length, 3);

      const blocked = await postJson(page, "/api/scenarios/generate", {
        entityId: other.id,
        sourceType: "text",
        rawText,
      });
      assert.equal(blocked.status, 403);
    });

    await context.close();
  }

  // --------------------------------------------------------------- alcaldía
  {
    const { context, page } = await newPage(browser);

    await test("admin: aterriza en /impacto con el tablero en vivo", async () => {
      await login(page, ACCOUNTS.admin);
      assert.equal(new URL(page.url()).pathname, "/impacto");
      await page.waitForSelector("text=Impacto y brechas de confianza");
      await page.waitForSelector('nav a[href="/impacto"]');
      await page.waitForSelector("text=Sesiones evaluadas");
      await page.waitForSelector("text=Última práctica registrada");
      await shot(page, "08-admin-impacto");
    });

    await test("admin: nav limitada a / e /impacto y /entidades lo devuelve a /impacto", async () => {
      const links = await page.locator('nav[aria-label="Navegación por rol"] a').evaluateAll(
        (nodes) => nodes.map((node) => node.getAttribute("href"))
      );
      assert.deepEqual(links, ["/", "/impacto"]);

      await page.goto(`${BASE_URL}/entidades`, { waitUntil: "domcontentloaded" });
      await page.waitForURL((url) => new URL(url).pathname === "/impacto", {
        timeout: 15_000,
      });
    });

    await test("admin: el tablero no expone documentos ni correos", async () => {
      const text = await page.locator("body").innerText();
      assert.doesNotMatch(text, /\d{6,}/, "el tablero no debe mostrar documentos");
      assert.doesNotMatch(text, /[\w.+-]+@[\w-]+\.[\w.]+/, "sin correos en el tablero");
    });

    await test("admin: /login con sesión activa lo devuelve a su vista", async () => {
      await page.goto(`${BASE_URL}/login`, { waitUntil: "domcontentloaded" });
      await page.waitForURL((url) => new URL(url).pathname === "/impacto", {
        timeout: 15_000,
      });
    });

    await context.close();
  }

  await browser.close();

  const failed = results.filter((result) => !result.ok);
  console.log(`\n${results.length - failed.length}/${results.length} pruebas E2E pasaron.`);
  console.log(`Evidencias en ${path.relative(process.cwd(), ARTIFACTS_DIR)}/`);

  if (failed.length > 0) {
    process.exitCode = 1;
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
