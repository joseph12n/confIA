#!/usr/bin/env node
/**
 * Matriz de QA de la demo ConfIA — recorrido automatizado SIN micrófono (#13).
 *
 * Alimenta `docs/QA-MATRIZ.md` (rama `feat/kevin-13-qa`, PR #99) con evidencia
 * reproducible sobre el deploy HTTPS, usando el Microsoft Edge ya instalado en
 * Windows vía `playwright-core` (no descarga navegadores).
 *
 *   node tests/qa-demo-matrix.mjs
 *   BASE_URL=https://… QA_ARTIFACTS_DIR=artifacts/qa node tests/qa-demo-matrix.mjs
 *
 * Variables:
 *   BASE_URL          URL base (por defecto https://confia-govtech.vercel.app)
 *   QA_ARTIFACTS_DIR  carpeta de capturas y resumen (por defecto artifacts/qa)
 *   QA_HEADLESS       "false" abre Edge visible (por defecto headless)
 *   QA_EDGE_PATH      ruta explícita a msedge.exe si el canal no resuelve
 *
 * Checks que ejecuta (IDs de docs/QA-MATRIZ.md §4):
 *   L-01  Tres accesos demo de 1 clic en /login
 *   H-01  El deploy sirve /api/auth/demo-accounts con 3 cuentas (README:125)
 *   L-03  entity_lead aterriza en /entidades y /impacto lo devuelve allí
 *   T-01  Modo *Texto de protocolo*: borrador con 3 puntos, SIN publicar
 *   C-01  /impacto pide /api/dashboard sin caché al pulsar el botón
 *   H-02  Etiqueta real del botón de actualización del tablero
 *   P-04  Coherencia del umbral de privacidad con los participantes del tablero
 *   B-01  Compositor de respuesta visible sin scroll a 1440×900 (regresión de altura)
 *   GUARD Ninguna escritura en la base de la demo durante el recorrido
 *
 * QUEDA MANUAL (no se automatiza aquí, y el script no lo simula):
 *   - Micrófono y anti-eco: V-01…V-10 (permiso real del navegador, dictado
 *     `es-CO`, locución del ciudadano y cancelación de `speechSynthesis`).
 *     Este script nunca pulsa *Conversar* ni pide permiso de micrófono.
 *   - Práctica completa y reporte: B-02…B-09, R-02, R-03, R-04, C-03, P-01:
 *     exigen enviar turnos y evaluar, lo que escribe en la base de la demo.
 *   - Publicación de escenarios: T-02, T-03, T-05 (publicar escribe en la base).
 *   - Autenticación y privacidad de cookie/logs: L-02, L-04, L-05, L-06,
 *     P-02, P-03, P-05, P-06.
 *
 * El recorrido es de sólo lectura: no publica escenarios, no evalúa, no envía
 * turnos y no pulsa el micrófono. El único POST permitido es
 * `/api/scenarios/generate` (devuelve un borrador y no persiste nada) y el
 * `demo-login` del botón de 1 clic. El check GUARD falla si el navegador llega
 * a enviar `POST /api/scenarios` (publicar), `POST /api/evaluate` o
 * `POST /api/chat`.
 */
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { chromium } from "playwright-core";

const BASE_URL = (process.env.BASE_URL ?? "https://confia-govtech.vercel.app").replace(
  /\/+$/,
  ""
);
const ARTIFACTS_DIR = path.resolve(process.env.QA_ARTIFACTS_DIR ?? "artifacts/qa");
const HEADLESS = (process.env.QA_HEADLESS ?? "true").trim().toLowerCase() !== "false";
const VIEWPORT = { width: 1440, height: 900 };
const NAV_TIMEOUT = 45_000;
const DRAFT_TIMEOUT = 120_000;

/** Selector de la tarjeta de accesos demo del jurado (login/page.tsx). */
const DEMO_SECTION = 'section[aria-labelledby="demo-access-title"]';
const ROLE_NAV = 'nav[aria-label="Navegación por rol"]';

/** Texto de protocolo de prueba: sin PII, sólo para generar el borrador. */
const PROTOCOL_TEXT =
  "Protocolo de prueba QA (sin datos personales): atención preferencial a personas " +
  "mayores en ventanilla única, explicación en lenguaje claro del documento exacto que " +
  "falta y confirmación de comprensión con el siguiente paso concreto antes de despedir, " +
  "según el Manual de Servicio v3 (criterio P2.9).";

/** Rutas que escriben en la base de la demo: el recorrido no debe tocarlas. */
const WRITE_PATHS = new Set(["/api/scenarios", "/api/evaluate", "/api/chat"]);

const EDGE_CANDIDATES = [
  process.env.QA_EDGE_PATH,
  "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
  "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe",
].filter((candidate) => typeof candidate === "string" && candidate.length > 0);

const MANUAL = [
  "V-01…V-10: voz es-CO, anti-eco y permisos de micrófono (requieren micrófono real y percepción humana).",
  "B-02…B-09: turnos, reporte, alertas y mínimo de 2 turnos (requieren enviar turnos y evaluar).",
  "R-02, R-03, R-04 y C-03: resiliencia del proveedor y frescura del tablero con una práctica nueva (escriben en la base).",
  "T-02, T-03, T-05: URL ilegible, publicación y catálogo (publicar escribe en la base de la demo).",
  "L-02, L-04, L-05, L-06: selector libre de rol, cookie HttpOnly, logout y vistas sin sesión.",
  "P-01, P-02, P-03, P-05, P-06: guard de PII, esquema, logs, rankings y cookie anónima.",
];

/** El check B-01 de la matriz cubre los 4 turnos; aquí sólo la regresión de altura. */
const B01_NOTE =
  "B-01 de la matriz certifica el máximo de 4 turnos (manual); esta corrida certifica la " +
  "regresión de altura ya corregida: el compositor de respuesta queda visible sin scroll a 1440×900.";

/** 401 esperados mientras el contexto es anónimo (login y cabina sin sesión). */
const ANONYMOUS_401 = new Set(["/api/auth/me", "/api/me/progress"]);

const results = [];
const forbiddenWrites = [];
const unexpectedHttp = [];
/** Páginas cuyo contexto ya inició sesión (para no marcar el 401 inicial). */
const sessionEstablished = new WeakSet();

// ───────────────────────────────────────────────────────────── helpers de artefactos

async function shot(page, name, { fullPage = true } = {}) {
  await mkdir(ARTIFACTS_DIR, { recursive: true });
  const file = path.join(ARTIFACTS_DIR, `${name}.png`);
  await page.screenshot({ path: file, fullPage });
  return path.relative(process.cwd(), file).split(path.sep).join("/");
}

/** Fragmento de texto visible, para que una FALLA traiga evidencia legible. */
async function visibleText(page, limit = 240) {
  try {
    const text = await page.locator("body").innerText();
    return text.replace(/\s+/g, " ").trim().slice(0, limit);
  } catch {
    return "(no se pudo leer el texto de la página)";
  }
}

/**
 * Espera a que el texto de la página deje de cambiar. Las cifras del tablero
 * usan `CountUp` (0,6 s de animación desde el valor anterior), así que sin esta
 * espera la captura puede mostrar un conteo intermedio y no el valor real.
 */
async function waitForStableText(page, { timeout = 10_000, quiet = 300 } = {}) {
  const deadline = Date.now() + timeout;
  let previous = null;
  while (Date.now() < deadline) {
    const current = await page.locator("body").innerText();
    if (previous !== null && current === previous) return true;
    previous = current;
    await page.waitForTimeout(quiet);
  }
  return false;
}

function describe(error) {
  return error instanceof Error ? error.message : String(error);
}

/** Valor renderizado de una tarjeta `Stat` del tablero (label → cifra). */
async function readStat(page, label) {
  return page.evaluate((wanted) => {
    const labelNode = [...document.querySelectorAll("p")].find(
      (node) => (node.textContent ?? "").trim() === wanted
    );
    if (!labelNode) return null;
    const root =
      labelNode.closest("div.flex.min-w-0.flex-col") ??
      labelNode.parentElement?.parentElement ??
      null;
    const valueNode = root ? root.querySelector("p.tabular-nums") : null;
    return valueNode ? (valueNode.textContent ?? "").replace(/\s+/g, " ").trim() : null;
  }, label);
}

/** Geometría del compositor de la cabina, en píxeles CSS del viewport. */
function measureComposer(page) {
  return page.evaluate(() => {
    const input = document.querySelector("#server-turn");
    const form = input?.closest("form") ?? null;
    const enviar = [...document.querySelectorAll("button")].find(
      (node) => (node.textContent ?? "").trim() === "Enviar"
    );
    const conversar = [...document.querySelectorAll("button")].some((node) =>
      /Conversar|Hablar/.test(node.textContent ?? "")
    );
    const rect = (element) =>
      element
        ? (() => {
            const box = element.getBoundingClientRect();
            return {
              top: Math.round(box.top),
              bottom: Math.round(box.bottom),
              left: Math.round(box.left),
              right: Math.round(box.right),
            };
          })()
        : null;
    return {
      viewport: { width: window.innerWidth, height: window.innerHeight },
      scrollY: Math.round(window.scrollY),
      pageHeight: document.scrollingElement
        ? document.scrollingElement.scrollHeight
        : null,
      input: rect(input),
      form: rect(form),
      enviar: rect(enviar),
      hasVoiceButton: conversar,
      turnValue: input instanceof HTMLInputElement ? input.value : null,
    };
  });
}

// ────────────────────────────────────────────────────────────── navegador y sesión

async function launchEdge() {
  const attempts = [];

  // 1) Canal registrado de Edge (mismo camino que tests/e2e-auth-roles.mjs).
  try {
    const browser = await chromium.launch({ channel: "msedge", headless: HEADLESS });
    return { browser, label: "Microsoft Edge (channel msedge)" };
  } catch (error) {
    attempts.push(`channel msedge: ${describe(error)}`);
  }

  // 2) Ejecutable explícito de Edge.
  for (const executablePath of EDGE_CANDIDATES) {
    if (!existsSync(executablePath)) {
      attempts.push(`inexistente: ${executablePath}`);
      continue;
    }
    try {
      const browser = await chromium.launch({ executablePath, headless: HEADLESS });
      return { browser, label: `Microsoft Edge (${executablePath})` };
    } catch (error) {
      attempts.push(`${executablePath}: ${describe(error)}`);
    }
  }

  // 3) Último recurso: Chrome instalado.
  try {
    const browser = await chromium.launch({ channel: "chrome", headless: HEADLESS });
    return { browser, label: "Google Chrome (respaldo, Edge no disponible)" };
  } catch (error) {
    attempts.push(`channel chrome: ${describe(error)}`);
  }

  throw new Error(`No fue posible lanzar Edge ni Chrome.\n  ${attempts.join("\n  ")}`);
}

async function newPage(browser) {
  const context = await browser.newContext({ viewport: VIEWPORT });
  const page = await context.newPage();
  page.on("console", (message) => {
    // Los fallos de red se informan desde `response` con su URL y su estado;
    // así no se duplican como "Failed to load resource".
    if (message.type() !== "error") return;
    if (message.text().startsWith("Failed to load resource")) return;
    console.warn(`          [consola] ${message.text()}`);
  });
  // Traza HTTP: distingue el 401 esperado de un contexto anónimo de un fallo real.
  page.on("response", (response) => {
    const status = response.status();
    if (status < 400) return;
    let pathname = response.url();
    try {
      pathname = new URL(response.url()).pathname;
    } catch {
      // Se conserva la URL cruda.
    }
    const expected = status === 401 && !sessionEstablished.has(page) && ANONYMOUS_401.has(pathname);
    console.warn(
      `          [http ${expected ? "esperado" : "INESPERADO"}] ${status} ${response.request().method()} ${pathname}`
    );
    if (!expected) {
      unexpectedHttp.push(`${status} ${response.request().method()} ${pathname}`);
    }
  });
  // Guard de escritura: cualquier POST que persista datos rompe la promesa de
  // "recorrido sin escribir" y hace fallar el check GUARD.
  page.on("request", (request) => {
    if (request.method() !== "POST") return;
    try {
      const { pathname } = new URL(request.url());
      if (WRITE_PATHS.has(pathname)) {
        forbiddenWrites.push(`${request.method()} ${pathname}`);
      }
    } catch {
      // URL no parseable: no aplica al guard.
    }
  });
  return { context, page };
}

/** Abre /login y espera la tarjeta de accesos demo (se hidrata en cliente). */
async function openLogin(page) {
  await page.goto(`${BASE_URL}/login`, { waitUntil: "domcontentloaded" });
  await page.waitForSelector(DEMO_SECTION, { timeout: NAV_TIMEOUT });
}

/** Entra con un acceso demo de 1 clic y espera la navegación fuera de /login. */
async function enterAs(page, roleLabel) {
  await openLogin(page);
  const target = page.locator(`${DEMO_SECTION} button`).filter({ hasText: roleLabel });
  const count = await target.count();
  assert.equal(
    count,
    1,
    `no se encontró un único acceso demo con "${roleLabel}" (encontrados: ${count})`
  );
  await target.first().click();
  await page.waitForURL((url) => url.pathname !== "/login", { timeout: NAV_TIMEOUT });
  await page.waitForLoadState("domcontentloaded");
  sessionEstablished.add(page);
}

// ────────────────────────────────────────────────────────────────── runner de checks

async function runCheck({ id, selector, page, fn }) {
  const startedAt = Date.now();
  try {
    const detail = await fn();
    const entry = {
      check: id,
      estado: "PASA",
      url: detail.url ?? (page ? page.url() : BASE_URL),
      selector,
      nota: detail.nota,
      evidencia: detail.evidencia ?? null,
    };
    results.push({ ...entry, ms: Date.now() - startedAt });
    console.log(`[OK]    ${id}  ${detail.nota}`);
    if (entry.evidencia) {
      console.log(`        ${entry.evidencia}`);
    }
    return entry;
  } catch (error) {
    const message = describe(error);
    let evidencia = null;
    if (page) {
      try {
        evidencia = await shot(page, `${id}-falla`);
      } catch {
        evidencia = null;
      }
    }
    const url = page ? page.url() : BASE_URL;
    const texto = page ? await visibleText(page) : "";
    const nota = `${message}${texto ? ` | texto visible: "${texto}"` : ""}`;
    results.push({
      check: id,
      estado: "FALLA",
      url,
      selector,
      nota,
      evidencia,
      ms: Date.now() - startedAt,
    });
    console.error(`[FALLA] ${id}  ${message}`);
    if (evidencia) {
      console.error(`        evidencia: ${evidencia}`);
      console.error(`        url: ${url}`);
    }
    return null;
  }
}

function jsonStatus(page, pathname) {
  return page.evaluate(async (url) => {
    const response = await fetch(url, { cache: "no-store" });
    return {
      status: response.status,
      cacheControl: response.headers.get("cache-control"),
      body: await response.json().catch(() => null),
    };
  }, pathname);
}

// ────────────────────────────────────────────────────────────────────────── main

async function main() {
  console.log(`Matriz de QA de la demo (sin micrófono) contra ${BASE_URL}`);
  console.log(`Artefactos: ${path.relative(process.cwd(), ARTIFACTS_DIR) || "."}\n`);

  const { browser, label } = await launchEdge();
  console.log(`Navegador: ${label}${HEADLESS ? " · headless" : " · visible"}`);
  console.log(`Viewport: ${VIEWPORT.width}×${VIEWPORT.height}\n`);

  try {
    // ────────────────────────────────────── L-01 / H-01: login y accesos demo
    {
      const { context, page } = await newPage(browser);

      await runCheck({
        id: "L-01",
        selector: `${DEMO_SECTION} button`,
        page,
        fn: async () => {
          await openLogin(page);
          const buttons = page.locator(`${DEMO_SECTION} button`);
          await buttons.first().waitFor({ timeout: NAV_TIMEOUT });
          const count = await buttons.count();
          assert.equal(count, 3, `se esperaban 3 accesos demo y hay ${count}`);

          const labels = [];
          for (let index = 0; index < count; index += 1) {
            labels.push((await buttons.nth(index).innerText()).replace(/\s+/g, " ").trim());
          }
          // Cada botón muestra el documento demo (no introduce credenciales a mano).
          for (const document of ["10203040", "99887766", "77665544"]) {
            assert.ok(
              labels.some((text) => text.includes(document)),
              `falta el documento demo ${document} en los accesos: ${labels.join(" | ")}`
            );
          }
          // El formulario manual sigue disponible junto a los accesos de 1 clic.
          assert.equal(await page.locator("#login-document").count(), 1);
          assert.equal(await page.locator("#login-password").count(), 1);

          const evidencia = await shot(page, "L-01-accesos-demo");
          return {
            url: page.url(),
            nota: `3 accesos demo de 1 clic visibles y con documento: ${labels.join(" | ")}`,
            evidencia,
          };
        },
      });

      await runCheck({
        id: "H-01",
        selector: `${DEMO_SECTION} + GET /api/auth/demo-accounts`,
        page,
        fn: async () => {
          const probe = await jsonStatus(page, "/api/auth/demo-accounts");
          assert.equal(probe.status, 200, `demo-accounts respondió ${probe.status}`);
          const accounts = probe.body?.accounts ?? [];
          assert.equal(
            accounts.length,
            3,
            `demo-accounts devolvió ${accounts.length} cuentas en lugar de 3`
          );
          assert.equal(probe.cacheControl, "no-store");
          const roles = accounts.map((account) => account.role).sort();
          assert.deepEqual(roles, ["admin", "entity_lead", "server"]);
          return {
            url: `${BASE_URL}/login`,
            nota:
              "El deploy sirve los 3 accesos demo (DEMO_ACCOUNTS=1 y NEXT_PUBLIC_APP_ENV≠production): " +
              "H-01 (README.md:125) no se reproduce en este deploy.",
          };
        },
      });

      await context.close();
    }

    // ───────────────────────────────────────────── L-03 / T-01: líder de entidad
    {
      const { context, page } = await newPage(browser);

      await runCheck({
        id: "L-03",
        selector: `${DEMO_SECTION} button (Líder de Entidad) · ${ROLE_NAV} a`,
        page,
        fn: async () => {
          await enterAs(page, "Líder de Entidad");
          await page.waitForURL((url) => url.pathname === "/entidades", {
            timeout: NAV_TIMEOUT,
          });
          await page
            .getByRole("heading", { name: /Fábrica autónoma de escenarios/ })
            .waitFor({ timeout: NAV_TIMEOUT });

          const links = (
            await page
              .locator(`${ROLE_NAV} a`)
              .evaluateAll((nodes) => nodes.map((node) => node.getAttribute("href")))
          ).sort();
          assert.deepEqual(
            links,
            ["/", "/entidades"],
            `la nav de entity_lead no está acotada a su vista: ${JSON.stringify(links)}`
          );

          const evidencia = await shot(page, "L-03-redireccion-entidad");

          // Bloqueo de la otra vista privada: /impacto vuelve a /entidades.
          await page.goto(`${BASE_URL}/impacto`, { waitUntil: "domcontentloaded" });
          await page.waitForURL((url) => url.pathname === "/entidades", {
            timeout: 20_000,
          });

          return {
            url: `${BASE_URL}/entidades`,
            nota: `entity_lead aterriza en /entidades (nav: ${links.join(", ")}); /impacto redirige a /entidades`,
            evidencia,
          };
        },
      });

      await runCheck({
        id: "T-01",
        selector:
          'button[role="radio"] "Texto de protocolo" · #raw-protocol-text · button "Generar borrador de escenario" · input[id^="protocol-point-"]',
        page,
        fn: async () => {
          await page.goto(`${BASE_URL}/entidades`, { waitUntil: "domcontentloaded" });
          await page
            .getByRole("radio", { name: "Texto de protocolo", exact: true })
            .click();

          const textarea = page.locator("#raw-protocol-text");
          await textarea.waitFor({ timeout: NAV_TIMEOUT });
          await textarea.fill(PROTOCOL_TEXT);
          assert.ok(
            (await textarea.inputValue()).length >= 30,
            "el protocolo de prueba debe superar los 30 caracteres"
          );

          await page
            .getByRole("button", { name: /Generar borrador de escenario/i })
            .click();

          // El borrador aparece en la vista previa editable; NO se publica.
          await page.waitForSelector("#draft-title", { timeout: DRAFT_TIMEOUT });

          const points = page.locator('input[id^="protocol-point-"]');
          const pointCount = await points.count();
          assert.equal(
            pointCount,
            3,
            `el borrador debe traer 3 puntos de protocolo y trajo ${pointCount}`
          );
          for (let index = 0; index < pointCount; index += 1) {
            const value = (await points.nth(index).inputValue()).trim();
            assert.ok(value.length > 0, `el punto ${index + 1} del borrador llegó vacío`);
          }

          const origin = (await page.getByText(/^Origen: /).first().innerText())
            .replace(/\s+/g, " ")
            .trim();
          // El borrador queda listo para publicar: el botón existe y no se pulsa.
          assert.equal(
            await page.getByRole("button", { name: /Publicar escenario/i }).count(),
            1,
            "el borrador debe ofrecer *Publicar escenario* (sólo se verifica, no se pulsa)"
          );

          // Doble prueba de "no publicar": el título del borrador no está en el
          // catálogo que sirve la API.
          const draftTitle = (await page.locator("#draft-title").inputValue()).trim();
          const catalog = await jsonStatus(page, "/api/entities");
          assert.equal(catalog.status, 200, `el catálogo respondió ${catalog.status}`);
          const titles = (catalog.body?.scenarios ?? []).map((scenario) => scenario.title);
          assert.ok(
            !titles.includes(draftTitle),
            `el borrador "${draftTitle}" ya aparece publicado en el catálogo`
          );

          const evidencia = await shot(page, "T-01-borrador-texto");
          return {
            url: page.url(),
            nota:
              `Borrador generado desde texto con 3 puntos (${origin}, "${draftTitle}"); no publicado: ` +
              `sin POST /api/scenarios y el catálogo sigue con ${titles.length} escenarios`,
            evidencia,
          };
        },
      });

      await context.close();
    }

    // ──────────────────────────────────── C-01 / H-02 / P-04: alcaldía (impacto)
    {
      const { context, page } = await newPage(browser);

      await runCheck({
        id: "C-01",
        selector: `button "Actualizar" · GET /api/dashboard`,
        page,
        fn: async () => {
          await enterAs(page, "Alcaldía");
          await page.waitForURL((url) => url.pathname === "/impacto", {
            timeout: NAV_TIMEOUT,
          });
          await page
            .getByRole("heading", { name: /Impacto y brechas de confianza/ })
            .waitFor({ timeout: NAV_TIMEOUT });
          await page.getByText(/^Actualizado /).waitFor({ timeout: NAV_TIMEOUT });

          await waitForStableText(page);
          await shot(page, "C-01-tablero");

          const refresh = page.getByRole("button", { name: /Actualizar/i });
          const refreshCount = await refresh.count();
          assert.equal(
            refreshCount,
            1,
            `se esperaba un único botón de actualización y hay ${refreshCount}`
          );

          const responsePromise = page.waitForResponse(
            (response) =>
              response.url().includes("/api/dashboard") &&
              response.request().method() === "GET",
            { timeout: 30_000 }
          );
          await refresh.first().click();
          const response = await responsePromise;
          assert.equal(response.status(), 200, `el botón provocó ${response.status()}`);
          assert.equal(response.headers()["cache-control"], "no-store");
          const payload = await response.json().catch(() => null);

          // La lectura manual termina cuando el botón vuelve a estar habilitado.
          await page.waitForFunction(
            () => {
              const button = [...document.querySelectorAll("button")].find((node) =>
                /Actualizar/i.test(node.textContent ?? "")
              );
              return Boolean(button && !button.disabled);
            },
            undefined,
            { timeout: 30_000 }
          );
          await page.getByText(/^Actualizado /).waitFor({ timeout: NAV_TIMEOUT });

          await waitForStableText(page);

          // La cifra pintada debe ser la de la respuesta recién pedida: eso es
          // lo que demuestra que el tablero se releyó y se repintó.
          const shownSessions = await readStat(page, "Sesiones evaluadas");
          if (shownSessions !== null && shownSessions !== "—") {
            assert.equal(
              shownSessions,
              String(payload?.kpis?.totalSessions ?? ""),
              `la cifra pintada (${shownSessions}) no coincide con /api/dashboard`
            );
          }
          assert.ok(
            shownSessions !== null,
            "no se encontró la tarjeta *Sesiones evaluadas* del tablero"
          );

          const evidencia = await shot(page, "C-01-actualizado");
          return {
            url: page.url(),
            nota:
              "El botón de actualización vuelve a pedir /api/dashboard (200, Cache-Control: no-store) " +
              `y el tablero se repinta: *Sesiones evaluadas* muestra ${shownSessions}, la cifra de la respuesta. ` +
              "La marca *Actualizado …* se muestra con granularidad de minutos, así que puede no cambiar dentro del mismo minuto.",
            evidencia,
          };
        },
      });

      await runCheck({
        id: "H-02",
        selector: 'button con texto "Actualizar"',
        page,
        fn: async () => {
          const button = page.getByRole("button", { name: /Actualizar/i }).first();
          await button.waitFor({ timeout: 15_000 });
          const label = (await button.innerText()).replace(/\s+/g, " ").trim();
          // Antes del PR #114 el botón decía "Actualizar datos" (H-02). Acepta
          // ambas etiquetas para poder correr el script antes y después del merge.
          assert.ok(
            ["Actualizar sin caché", "Actualizar datos"].includes(label),
            `la etiqueta real del botón cambió a algo inesperado: "${label}"`
          );
          const etiquetaPedida = label === "Actualizar sin caché";
          return {
            url: page.url(),
            nota: etiquetaPedida
              ? `Etiqueta real del botón: "${label}" (H-02 resuelto: coincide con la issue #13).`
              : `Etiqueta real del botón: "${label}" (no *Actualizar sin caché* como pide la issue #13; ` +
                "H-02 vigente y cosmético: el criterio funcional de C-01 se cumple. El PR #114 lo corrige).",
            evidencia: results.find((entry) => entry.check === "C-01")?.evidencia ?? null,
          };
        },
      });

      await runCheck({
        id: "P-04",
        selector: "GET /api/dashboard · kpis.participants · texto del tablero",
        page,
        fn: async () => {
          const dashboard = await jsonStatus(page, "/api/dashboard");
          assert.equal(dashboard.status, 200);
          const participants = dashboard.body?.kpis?.participants;
          assert.equal(
            typeof participants,
            "number",
            "el tablero no expone kpis.participants numérico"
          );

          const text = await page.locator("body").innerText();
          const hidden = /Oculto por privacidad/i.test(text);
          if (participants >= 5) {
            assert.equal(
              hidden,
              false,
              `con ${participants} participantes deben verse los agregados`
            );
            assert.match(text, /Sesiones evaluadas/);
          } else {
            assert.equal(
              hidden,
              true,
              `con ${participants} participantes el detalle debe ocultarse`
            );
          }

          return {
            url: page.url(),
            nota:
              `Umbral coherente con ${participants} participantes: ` +
              (hidden ? "detalle oculto por privacidad (< 5)" : "agregados visibles (>= 5)"),
            evidencia: null,
          };
        },
      });

      await context.close();
    }

    // ─────────────────────────────────────────── B-01: cabina del servidor público
    {
      const { context, page } = await newPage(browser);

      await runCheck({
        id: "B-01",
        selector: '#server-turn · form del compositor · button "Enviar"',
        page,
        fn: async () => {
          await enterAs(page, "Servidor Público");
          await page.waitForURL((url) => url.pathname === "/", {
            timeout: NAV_TIMEOUT,
          });
          // La cabina cambia de alto cuando `useSession` resuelve (el panel
          // *Mi avance* sólo existe con sesión): se mide con el layout final.
          await page.waitForSelector("#personal-progress-title", {
            timeout: NAV_TIMEOUT,
          });
          await page.waitForSelector("#server-turn", { timeout: NAV_TIMEOUT });
          await page
            .getByRole("button", { name: "Enviar", exact: true })
            .waitFor({ timeout: NAV_TIMEOUT });

          // Sin scroll: se mide con la ventana arriba y el tamaño real del viewport.
          await page.evaluate(() => window.scrollTo(0, 0));
          // La geometría se estabiliza cuando termina el reflujo de la sesión.
          let geometry = await measureComposer(page);
          for (let attempt = 0; attempt < 12; attempt += 1) {
            await page.waitForTimeout(150);
            const next = await measureComposer(page);
            if (JSON.stringify(next) === JSON.stringify(geometry)) break;
            geometry = next;
          }

          assert.deepEqual(
            geometry.viewport,
            { width: VIEWPORT.width, height: VIEWPORT.height },
            `viewport inesperado: ${JSON.stringify(geometry.viewport)}`
          );
          assert.equal(geometry.scrollY, 0, "la cabina no debe requerir scroll para el compositor");
          assert.ok(geometry.form, "no se encontró el formulario del compositor");
          assert.ok(
            geometry.input.bottom <= VIEWPORT.height && geometry.input.top >= 0,
            `el campo de respuesta no está completo en pantalla: ${JSON.stringify(geometry.input)}`
          );
          assert.ok(
            geometry.form.bottom <= VIEWPORT.height,
            `el compositor desborda el viewport (abajo ${geometry.form.bottom} > ${VIEWPORT.height})`
          );
          assert.ok(
            geometry.enviar &&
              geometry.enviar.bottom <= VIEWPORT.height &&
              geometry.enviar.top >= 0,
            `el botón *Enviar* no está visible sin scroll: ${JSON.stringify(geometry.enviar)}`
          );
          assert.equal(geometry.turnValue, "", "no debe haber texto escrito en el turno");
          assert.ok(
            geometry.hasVoiceButton,
            "el compositor debe ofrecer el botón de voz junto al campo de teclado"
          );

          // Captura de viewport (no fullPage): es la prueba de "visible sin scroll".
          const evidencia = await shot(page, "B-01-cabina-compositor", { fullPage: false });

          const overflow =
            geometry.pageHeight !== null ? geometry.pageHeight - VIEWPORT.height : 0;
          return {
            url: page.url(),
            nota:
              `Compositor visible sin scroll a ${VIEWPORT.width}×${VIEWPORT.height} ` +
              `(form bottom ${geometry.form.bottom} px, *Enviar* bottom ${geometry.enviar.bottom} px). ` +
              B01_NOTE +
              (overflow > 0
                ? ` Observación: la página todavía mide ${geometry.pageHeight} px y desplaza ${overflow} px por el pie de página, sin afectar al compositor.`
                : ""),
            evidencia,
          };
        },
      });

      await context.close();
    }

    // ─────────────────────────────────────────────────────────── GUARD de escritura
    await runCheck({
      id: "GUARD",
      selector: "POST /api/scenarios · POST /api/evaluate · POST /api/chat",
      page: null,
      fn: async () => {
        assert.deepEqual(
          forbiddenWrites,
          [],
          `el recorrido envió escrituras prohibidas: ${forbiddenWrites.join(", ")}`
        );
        return {
          url: BASE_URL,
          nota:
            "El recorrido no publicó escenarios, no evaluó y no envió turnos: sólo " +
            "demo-login, GET de catálogo/tablero y POST /api/scenarios/generate (borrador en memoria).",
        };
      },
    });
  } finally {
    await browser.close();
  }

  // ─────────────────────────────────────────────────────────────── resumen final
  const failed = results.filter((result) => result.estado === "FALLA");
  const summary = {
    generadoEn: new Date().toISOString(),
    baseUrl: BASE_URL,
    navegador: label,
    headless: HEADLESS,
    viewport: `${VIEWPORT.width}x${VIEWPORT.height}`,
    httpInesperado: unexpectedHttp,
    manual: MANUAL,
    resumen: {
      total: results.length,
      pasa: results.length - failed.length,
      falla: failed.length,
    },
    checks: results.map((result) => ({
      check: result.check,
      estado: result.estado,
      url: result.url,
      selector: result.selector,
      nota: result.nota,
      evidencia: result.evidencia,
      duracionMs: result.ms,
    })),
  };

  await mkdir(ARTIFACTS_DIR, { recursive: true });
  const summaryFile = path.join(ARTIFACTS_DIR, "resumen.json");
  await writeFile(summaryFile, `${JSON.stringify(summary, null, 2)}\n`, "utf8");

  console.log(
    `\n${results.length - failed.length}/${results.length} checks pasaron.` +
      ` Resumen: ${path.relative(process.cwd(), summaryFile).split(path.sep).join("/")}`
  );
  console.log(
    `Capturas en ${path.relative(process.cwd(), ARTIFACTS_DIR).split(path.sep).join("/") || "."}/`
  );
  if (unexpectedHttp.length > 0) {
    console.warn(
      `Respuestas HTTP inesperadas (registradas en resumen.json): ${unexpectedHttp.join(", ")}`
    );
  }
  console.log(
    "Manual (no automatizado aquí): micrófono/anti-eco V-01…V-10, turnos y reporte B-02…B-09, " +
      "publicación T-02/T-03/T-05, frescura C-03/R-04 y privacidad de cookie/logs."
  );

  if (failed.length > 0) {
    process.exitCode = 1;
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
