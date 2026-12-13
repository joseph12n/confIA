#!/usr/bin/env node
/**
 * Ensayo cronometrado de los 3 actos de la demo ConfIA (#14).
 *
 * Cronometra el guion real del pitch —Entidades → Cabina → Impacto— contra el
 * deploy de producción, con Playwright y el Microsoft Edge ya instalado en
 * Windows (`playwright-core` no descarga navegadores).
 *
 *   node tests/rehearsal-timed.mjs
 *   BASE_URL=https://… REHEARSAL_HEADLESS=true node tests/rehearsal-timed.mjs
 *   REHEARSAL_PACED=true node tests/rehearsal-timed.mjs   ← ensayo narrado
 *
 * Variables:
 *   BASE_URL                  URL base (por defecto https://confia-govtech.vercel.app)
 *   REHEARSAL_ARTIFACTS_DIR   carpeta de capturas y JSON (por defecto artifacts/rehearsal)
 *   REHEARSAL_HEADLESS        "true" corre sin ventana (por defecto "false": Edge visible)
 *   REHEARSAL_EDGE_PATH       ruta explícita a msedge.exe si el canal no resuelve
 *   REHEARSAL_PACED           "true" usa la narración TTS como metrónomo (modo narrado)
 *   REHEARSAL_NARRATION       MP3 de la narración
 *                             (por defecto artifacts/rehearsal/narracion/narracion-completa.mp3)
 *   REHEARSAL_FFPLAY_PATH     ruta absoluta a ffplay.exe si no está en una de las
 *                             rutas conocidas (ffmpeg, WinGet); sin él no hay compás
 *                             y el ensayo narrado no puede veredictar PASA
 *
 * ESCRIBE EN LA BASE DE LA DEMO, a propósito: cada corrida publica 1 escenario
 * (`POST /api/scenarios`) y evalúa 1 práctica (`POST /api/evaluate`). Nunca
 * ejecuta `pnpm db:reset` ni borra datos.
 *
 * Presupuesto (contrato de la issue #14):
 *   acto 1 ≤ 45 s · acto 2 ≤ 60 s · acto 3 ≤ 30 s · suma de actos ≤ 135 s
 *   El cierre hablado de 5 s se suma a mano: total ≤ 140 s.
 *
 * Modo narrado (REHEARSAL_PACED=true) — ensayo 2, sin tocar el modo normal:
 *   Lanza `ffplay -nodisp -autoexit -loglevel quiet <narración>` y toma t0 al
 *   arrancarlo. Cada acto espera el inicio de su ventana del guion y se ejecuta
 *   contra el reloj de la narración:
 *     acto 1  0:28–0:58 · acto 2  0:58–1:28 · acto 3  1:50–2:10 · cierre hasta 2:18
 *   Por acto se registran `inicioReal`, `finReal`, `dentroDeVentana` y
 *   `desbordeSegundos`; la corrida termina a los 138 s y cierra ffplay.
 *   La narración dura ~71,84 s (7 líneas), así que a partir de ~1:12 el compás
 *   es silencio: el video lo cubre con música y animaciones. El ensayo solo
 *   verifica que cada acto entre en su ventana.
 *
 * Veredicto y código de salida:
 *   PASA      todo en presupuesto (o, en modo narrado, los 3 actos dentro de su
 *             ventana y total ≤ 140 s) y todas las señales        → 0
 *   LENTO     flujo completo, pero algún acto se desborda          → 1
 *   NO PASA   falta una señal, hubo un error o, en modo narrado, no sonó el
 *             compás de audio (ffplay no arrancó)                 → 2
 *
 * Artefactos por corrida:
 *   artifacts/rehearsal/ensayo-<AAAAMMDD-HHmm>.json (sufijo "-2", "-3"… si otra
 *   corrida arrancó en el mismo minuto, para no sobrescribir la anterior)
 *   artifacts/rehearsal/ensayo-narrado-<AAAAMMDD-HHmm>.json con el bloque
 *   `ventanas` (solo en REHEARSAL_PACED=true)
 *   artifacts/rehearsal/01-login.png, 02-acto1-borrador.png,
 *   03-acto1-publicado.png, 04-acto2-turnos.png, 05-acto2-reporte.png,
 *   06-acto3-tablero.png
 *
 * Medición: `performance.now()` en cada paso. El acto 2 se automatiza por
 * teclado (sin micrófono): certifica el flujo, no la voz ni el anti-eco.
 * Envía los 4 turnos que admite la cabina (`MAX_SERVER_TURNS` en
 * src/components/interview/InterviewBooth.tsx); al 4.º el campo se bloquea y
 * queda disponible *Finalizar y Evaluar*.
 */
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { existsSync, readdirSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { performance } from "node:perf_hooks";
import { chromium } from "playwright-core";

function trimTrailingSlashes(value) {
  let result = value;
  while (result.endsWith("/")) result = result.slice(0, -1);
  return result;
}

const BASE_URL = trimTrailingSlashes(
  process.env.BASE_URL ?? "https://confia-govtech.vercel.app"
);
const ARTIFACTS_DIR = path.resolve(
  process.env.REHEARSAL_ARTIFACTS_DIR ?? "artifacts/rehearsal"
);
const HEADLESS = (process.env.REHEARSAL_HEADLESS ?? "false").trim().toLowerCase() === "true";

/**
 * Modo narrado: la narración TTS es el metrónomo y las ventanas son las del
 * guion (`references/guion-confia.md` y `artifacts/rehearsal/narracion/cues.md`).
 * Sin `REHEARSAL_PACED` el script se comporta exactamente como antes.
 */
const PACED = (process.env.REHEARSAL_PACED ?? "false").trim().toLowerCase() === "true";
const NARRATION_FILE = path.resolve(
  process.env.REHEARSAL_NARRATION ??
    "artifacts/rehearsal/narracion/narracion-completa.mp3"
);
const NARRATION_TIMELINE = path.join(path.dirname(NARRATION_FILE), "timeline.json");

/**
 * Instalaciones de ffmpeg empaquetadas por WinGet (`Gyan.FFmpeg`): se enumeran
 * rutas absolutas dentro de sus carpetas, nunca un nombre resuelto por PATH.
 */
function wingetFfplayCandidates() {
  const packages = path.join(
    process.env.LOCALAPPDATA ?? "",
    "Microsoft",
    "WinGet",
    "Packages"
  );
  let entries;
  try {
    entries = readdirSync(packages, { withFileTypes: true });
  } catch {
    return [];
  }

  const found = [];
  for (const entry of entries) {
    if (!entry.isDirectory() || !entry.name.startsWith("Gyan.FFmpeg")) continue;
    const root = path.join(packages, entry.name);
    let builds;
    try {
      builds = readdirSync(root, { withFileTypes: true });
    } catch {
      continue;
    }
    for (const build of builds) {
      if (!build.isDirectory()) continue;
      const candidate = path.join(root, build.name, "bin", "ffplay.exe");
      if (existsSync(candidate)) found.push(candidate);
    }
  }
  return found;
}

/**
 * `ffplay` del modo narrado se lanza siempre con una ruta absoluta verificada,
 * igual que `EDGE_CANDIDATES`: el binario no se resuelve por PATH al crear el
 * proceso. `REHEARSAL_FFPLAY_PATH` manda si está definida.
 */
const FFPLAY_CANDIDATES = [
  process.env.REHEARSAL_FFPLAY_PATH,
  String.raw`C:\ffmpeg\bin\ffplay.exe`,
  String.raw`C:\Program Files\ffmpeg\bin\ffplay.exe`,
  ...(process.env.LOCALAPPDATA
    ? [
        path.join(
          process.env.LOCALAPPDATA,
          "Microsoft",
          "WinGet",
          "Links",
          "ffplay.exe"
        ),
      ]
    : []),
  ...wingetFfplayCandidates(),
].filter((candidate) => typeof candidate === "string" && candidate.length > 0);

const FFPLAY_PATH =
  FFPLAY_CANDIDATES.find((candidate) => existsSync(candidate)) ?? null;

/** Ventanas del guion en segundos desde el arranque de la narración. */
const PACED_WINDOWS = {
  A1: { inicio: 28, fin: 58, etiqueta: "0:28–0:58" },
  A2: { inicio: 58, fin: 88, etiqueta: "0:58–1:28" },
  A3: { inicio: 110, fin: 130, etiqueta: "1:50–2:10" },
};
const PACED_CLOSING_UNTIL = 138;
const PACED_TOTAL_LIMIT = 140;

const VIEWPORT = { width: 1440, height: 900 };
const DEVICE_SCALE_FACTOR = 2;

/** Presupuesto del contrato, en segundos. */
const ACT_BUDGET = { A1: 45, A2: 60, A3: 30 };
const SUM_ACT_BUDGET = 135;
const CLOSING_SECONDS = 5;
const TOTAL_TARGET = SUM_ACT_BUDGET + CLOSING_SECONDS;

const NAV_TIMEOUT = 45_000;
const CHAT_TIMEOUT = 90_000;
const EVAL_TIMEOUT = 120_000;
const DRAFT_TIMEOUT = 150_000;
const PUBLISH_TIMEOUT = 90_000;

const ACTS = {
  A1: { title: "Acto 1 · Entidades" },
  A2: { title: "Acto 2 · Cabina" },
  A3: { title: "Acto 3 · Impacto" },
};

/** URL oficial validada en docs/URLS-ENTIDADES.md §2.1 (Hábitat, HTTP 200). */
const HABITAT_URL =
  "https://habitatbogota.gov.co/transparencia/tramites-y-servicios/acompanamiento-en-servicios-publicos";

/**
 * Cuatro turnos de teclado (el máximo de la cabina), sin micrófono, con trato
 * digno, acción concreta y cierre explícito. Cada turno recibe respuesta del
 * ciudadano antes de enviar el siguiente.
 */
const TURNS = [
  "Buenos días, don Álvaro. Gracias por esperar y lamento mucho que lo hayan devuelto sin explicarle. Revisemos juntos su carpeta ahora mismo.",
  "Lo que falta es únicamente la copia del documento de identidad; no necesita volver mañana ni hacer otra fila. Hoy mismo le radico la solicitud y le entrego el número de caso.",
  "Le confirmo el paso a seguir: con este radicado tendrá respuesta en cinco días hábiles. ¿Le queda alguna duda antes de despedirnos?",
  "Y para que quede tranquilo: le dejo por escrito el número de radicado y el nombre de la persona que lo atendió, para que no tenga que repetir su historia. Si en esos cinco días hábiles no recibe respuesta, vuelve con este papel y lo atiendo yo mismo, sin fila.",
];

/** Selector de la tarjeta de accesos demo del jurado (login/page.tsx). */
const DEMO_SECTION = 'section[aria-labelledby="demo-access-title"]';
const TRANSCRIPT = 'div[aria-label="Transcripción de la práctica"]';

const EDGE_CANDIDATES = [
  process.env.REHEARSAL_EDGE_PATH,
  String.raw`C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe`,
  String.raw`C:\Program Files\Microsoft\Edge\Application\msedge.exe`,
].filter((candidate) => typeof candidate === "string" && candidate.length > 0);

const runStartedAt = new Date();
const runId = `${PACED ? "ensayo-narrado" : "ensayo"}-${localStamp(runStartedAt)}`;
const t0 = performance.now();

const steps = [];
const signals = [];
const screenshots = [];
const httpErrors = [];
const deployNotes = [];

/** Estado del modo narrado (vacío si `REHEARSAL_PACED` no está activo). */
const paced = {
  t0: null, // performance.now() inmediatamente antes de lanzar ffplay
  audio: false,
  audioDetalle: null,
  ffplay: null,
  arranqueMs: null,
  detenido: false,
  narracion: { segundos: null, escenas: [] },
  actos: {},
  totalSegundos: null,
};

const ids = {
  scenarioId: null,
  scenarioTitle: null,
  scenarioPersistedIn: null,
  draftOrigin: null,
  sessionId: null,
  latestPracticeSessionId: null,
  latestPracticeScenarioTitle: null,
};

function localStamp(date) {
  const pad = (value) => String(value).padStart(2, "0");
  return `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}-${pad(
    date.getHours()
  )}${pad(date.getMinutes())}`;
}

function seconds(ms) {
  return Math.round((ms / 1000) * 100) / 100;
}

function describe(error) {
  return error instanceof Error ? error.message : String(error);
}

/** Señal observable del guion: si falta, el veredicto es NO PASA. */
function signal(name, ok, detail = null) {
  signals.push({ señal: name, presente: Boolean(ok), detalle: detail });
  if (!ok) {
    const suffix = detail ? ` — ${detail}` : "";
    console.warn(`  [SEÑAL AUSENTE] ${name}${suffix}`);
  }
  return ok;
}

/** Texto visible recortado, para que una FALLA traiga evidencia legible. */
async function visibleText(page, limit = 240) {
  try {
    const text = await page.locator("body").innerText();
    return text.replace(/\s+/g, " ").trim().slice(0, limit);
  } catch {
    return "(no se pudo leer el texto de la página)";
  }
}

async function shot(page, name) {
  await mkdir(ARTIFACTS_DIR, { recursive: true });
  const file = path.join(ARTIFACTS_DIR, name);
  await page.screenshot({ path: file, fullPage: false });
  const relative = path.relative(process.cwd(), file).split(path.sep).join("/");
  screenshots.push(relative);
  return relative;
}

/** Un paso cronometrado. Si falla, registra la duración y propaga el error. */
async function step(act, name, fn) {
  const start = performance.now();
  try {
    const detail = await fn();
    const ms = performance.now() - start;
    steps.push({ act, name, seconds: seconds(ms), ok: true, detail: detail ?? null });
    console.log(`  [OK]    ${name} — ${seconds(ms).toFixed(2)} s`);
    return detail;
  } catch (error) {
    const ms = performance.now() - start;
    steps.push({ act, name, seconds: seconds(ms), ok: false, error: describe(error) });
    console.error(`  [FALLA] ${name} — ${seconds(ms).toFixed(2)} s — ${describe(error)}`);
    throw error;
  }
}

// ────────────────────────────────────────────────────────────── navegador y sesión

async function launchEdge() {
  const attempts = [];

  for (const headless of HEADLESS ? [true] : [false, true]) {
    try {
      const browser = await chromium.launch({ channel: "msedge", headless });
      return {
        browser,
        label: `Microsoft Edge (channel msedge)`,
        headless,
        note: headless !== HEADLESS ? "No se pudo abrir Edge visible: se corrió headless." : null,
      };
    } catch (error) {
      attempts.push(`channel msedge headless=${headless}: ${describe(error)}`);
    }
  }

  for (const executablePath of EDGE_CANDIDATES) {
    if (!existsSync(executablePath)) {
      attempts.push(`inexistente: ${executablePath}`);
      continue;
    }
    try {
      const browser = await chromium.launch({ executablePath, headless: HEADLESS });
      return {
        browser,
        label: `Microsoft Edge (${executablePath})`,
        headless: HEADLESS,
        note: null,
      };
    } catch (error) {
      attempts.push(`${executablePath}: ${describe(error)}`);
    }
  }

  try {
    const browser = await chromium.launch({ channel: "chrome", headless: HEADLESS });
    return {
      browser,
      label: "Google Chrome (respaldo, Edge no disponible)",
      headless: HEADLESS,
      note: null,
    };
  } catch (error) {
    attempts.push(`channel chrome: ${describe(error)}`);
  }

  throw new Error(`No fue posible lanzar Edge ni Chrome.\n  ${attempts.join("\n  ")}`);
}

async function newPage(browser) {
  const context = await browser.newContext({
    viewport: VIEWPORT,
    deviceScaleFactor: DEVICE_SCALE_FACTOR,
  });
  const page = await context.newPage();
  page.on("pageerror", (error) => {
    console.warn(`          [pageerror] ${describe(error)}`);
  });
  page.on("response", (response) => {
    if (response.status() < 500) return;
    let pathname = response.url();
    try {
      pathname = new URL(response.url()).pathname;
    } catch {
      // Se conserva la URL cruda.
    }
    httpErrors.push(`${response.status()} ${response.request().method()} ${pathname}`);
    console.warn(`          [http ${response.status()}] ${pathname}`);
  });
  return { context, page };
}

/** Abre /login y espera la tarjeta de accesos demo (se hidrata en cliente). */
async function openLogin(page) {
  await page.goto(`${BASE_URL}/login`, { waitUntil: "domcontentloaded" });
  await page.waitForSelector(DEMO_SECTION, { timeout: NAV_TIMEOUT });
}

/** Entra con un acceso demo de 1 clic y espera la navegación fuera de /login. */
async function enterAs(page, roleLabel, { open = true } = {}) {
  if (open) await openLogin(page);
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
  return roleLabel;
}

// ─────────────────────────────────────────────────────────────── helpers de cabina

/**
 * Cada turno de la transcripción es un hijo directo del `role="log"`, más el
 * indicador de espera. La transcripción arranca con el mensaje 0 del ciudadano,
 * así que tras N turnos del servidor debe haber 1 + 2N hijos y ningún indicador.
 */
async function waitForTranscript(page, expectedChildren, timeout = CHAT_TIMEOUT) {
  await page.waitForFunction(
    ({ selector, expected }) => {
      const log = document.querySelector(selector);
      if (!log) return false;
      if ((document.body.innerText ?? "").includes("El ciudadano está respondiendo")) {
        return false;
      }
      return log.children.length === expected;
    },
    { selector: TRANSCRIPT, expected: expectedChildren },
    { timeout }
  );
  return page.evaluate((selector) => {
    const log = document.querySelector(selector);
    return log ? log.children.length : -1;
  }, TRANSCRIPT);
}

async function lastCitizenText(page) {
  return page.evaluate((selector) => {
    const log = document.querySelector(selector);
    const last = log?.lastElementChild;
    return (last?.innerText ?? "").replace(/\s+/g, " ").trim();
  }, TRANSCRIPT);
}

/** Texto de la tarjeta *Última práctica registrada* (o null si no está). */
async function latestPracticeCardText(page) {
  try {
    const label = page.getByText("Última práctica registrada").first();
    if ((await label.count()) === 0) return null;
    const card = label.locator("xpath=ancestor::div[contains(@class,'rounded')][1]");
    if ((await card.count()) === 0) return null;
    return (await card.innerText()).replace(/\s+/g, " ").trim();
  } catch {
    return null;
  }
}

function waitForDashboardResponse(page, timeout) {
  return page.waitForResponse(
    (response) =>
      new URL(response.url()).pathname === "/api/dashboard" &&
      response.request().method() === "GET",
    { timeout }
  );
}

/**
 * Espera a que el texto de la página deje de cambiar. Las cifras del reporte y
 * del tablero usan `CountUp` (animación de 0,6 s desde 0), así que sin esta
 * espera la captura puede congelar un valor intermedio de la animación.
 */
async function waitForStableText(page, { timeout = 15_000, quiet = 350 } = {}) {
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

/** Cifra pintada junto a la etiqueta *Puntaje global* del reporte. */
function readGlobalScore(page) {
  return page.evaluate(() => {
    const label = [...document.querySelectorAll("p")].find(
      (node) => (node.textContent ?? "").trim().toLowerCase() === "puntaje global"
    );
    const value = label?.parentElement?.querySelector("p.tabular-nums");
    return value ? (value.textContent ?? "").replace(/\s+/g, " ").trim() : null;
  });
}

/** Ruta libre para el JSON de la corrida (dos corridas pueden caer en el mismo minuto). */
function uniqueSummaryPath(dir, id) {
  let candidate = path.join(dir, `${id}.json`);
  let suffix = 2;
  while (existsSync(candidate)) {
    candidate = path.join(dir, `${id}-${suffix}.json`);
    suffix += 1;
  }
  return candidate;
}

// ─────────────────────────────────────────────────────────────── reloj narrado

/** Segundos desde t0 (el arranque de la narración en modo narrado). */
function elapsedSeconds() {
  const origin = paced.t0 ?? t0;
  return Math.round(((performance.now() - origin) / 1000) * 100) / 100;
}

/** Espera hasta un instante del reloj narrado; si ya pasó, sigue de inmediato. */
async function waitUntilSeconds(target) {
  const deadline = (paced.t0 ?? t0) + target * 1000;
  while (performance.now() < deadline) {
    const remaining = deadline - performance.now();
    await new Promise((resolve) => setTimeout(resolve, Math.min(50, Math.max(1, remaining))));
  }
}

/**
 * Lanza ffplay con la narración completa y arranca el reloj justo antes.
 * Nunca lanza: si ffplay o el archivo fallan, deja `audio: false` y el ensayo
 * sigue midiendo sin audio (regla de la issue #14).
 */
function startNarration() {
  return new Promise((resolve) => {
    const fail = (detalle) => {
      paced.audio = false;
      paced.audioDetalle = detalle;
      console.warn(
        `  [audio] ffplay no arrancó (${detalle}) — el ensayo sigue midiendo sin audio.`
      );
      resolve({ audio: false, detalle });
    };

    if (!existsSync(NARRATION_FILE)) {
      fail(`no existe ${path.relative(process.cwd(), NARRATION_FILE)}`);
      return;
    }

    if (!FFPLAY_PATH) {
      fail("no se encontró ffplay.exe en una ruta conocida (define REHEARSAL_FFPLAY_PATH)");
      return;
    }

    paced.t0 = performance.now();
    let child;
    try {
      child = spawn(
        FFPLAY_PATH,
        ["-nodisp", "-autoexit", "-loglevel", "quiet", NARRATION_FILE],
        { stdio: "ignore", windowsHide: true }
      );
    } catch (error) {
      fail(describe(error));
      return;
    }

    paced.ffplay = child;
    child.once("spawn", () => {
      paced.audio = true;
      paced.audioDetalle = null;
      paced.arranqueMs = Math.round(performance.now() - paced.t0);
      const file = path.relative(process.cwd(), NARRATION_FILE).split(path.sep).join("/");
      console.log(`  [audio] ffplay · ${file} (arranque ${paced.arranqueMs} ms desde t0)`);
      resolve({ audio: true, detalle: null });
    });
    child.once("error", (error) => {
      paced.ffplay = null;
      fail(describe(error));
    });
    child.once("exit", (code) => {
      if (paced.ffplay === child) paced.ffplay = null;
      if (paced.detenido || code === 0) return;
      paced.audio = false;
      paced.audioDetalle = `ffplay terminó con código ${code}`;
      console.warn(`  [audio] ffplay terminó con código ${code} — se sigue midiendo sin audio.`);
    });
  });
}

/** Corta ffplay si `-autoexit` todavía no lo hizo. */
function stopNarration() {
  const child = paced.ffplay;
  paced.detenido = true;
  paced.ffplay = null;
  if (!child) return;
  try {
    child.kill();
  } catch {
    // Ya terminó por -autoexit.
  }
}

/** Duración real y líneas de la narración, leídas de `timeline.json`. */
async function readNarrationMeta() {
  try {
    const parsed = JSON.parse(await readFile(NARRATION_TIMELINE, "utf8"));
    const total = Number(parsed?.totalSegundos ?? parsed?.duracionCompletaSegundos);
    return {
      segundos: Number.isFinite(total) ? total : null,
      escenas: Array.isArray(parsed?.escenas)
        ? parsed.escenas.map((escena) => ({
            n: escena.n ?? null,
            escena: escena.escena ?? null,
            acto: escena.acto ?? null,
            finSegundos: escena.finSegundos ?? null,
          }))
        : [],
    };
  } catch {
    return { segundos: null, escenas: [] };
  }
}

function recordPacedAct(key, { inicioReal, finReal, esperaSegundos, error = null }) {
  const window = PACED_WINDOWS[key];
  const desbordeSegundos = Math.max(0, Math.round((finReal - window.fin) * 100) / 100);
  let estado = "falla";
  if (!error) estado = desbordeSegundos > 0 ? "desborde" : "dentro";
  const entry = {
    titulo: ACTS[key].title,
    ventanaSegundos: { inicio: window.inicio, fin: window.fin, etiqueta: window.etiqueta },
    inicioReal,
    finReal,
    duracionSegundos: Math.round((finReal - inicioReal) * 100) / 100,
    esperaSegundos,
    dentroDeVentana:
      !error && inicioReal >= window.inicio && finReal <= window.fin,
    desbordeSegundos,
    estado,
    error,
  };
  paced.actos[key] = entry;
  return entry;
}

/** Espera el inicio de la ventana del acto, lo ejecuta y mide su final. */
async function runPacedAct(key, fn) {
  const window = PACED_WINDOWS[key];
  const esperaDesde = elapsedSeconds();
  await waitUntilSeconds(window.inicio);
  const inicioReal = elapsedSeconds();
  const esperaSegundos = Math.round((inicioReal - esperaDesde) * 100) / 100;

  let entry;
  try {
    await fn();
  } catch (error) {
    entry = recordPacedAct(key, {
      inicioReal,
      finReal: elapsedSeconds(),
      esperaSegundos,
      error: describe(error),
    });
    console.error(
      `  [ventana] ${ACTS[key].title}: ${window.etiqueta} · falla a los ${entry.finReal.toFixed(2)} s`
    );
    throw error;
  }

  entry = recordPacedAct(key, { inicioReal, finReal: elapsedSeconds(), esperaSegundos });
  const estado = entry.dentroDeVentana
    ? "DENTRO"
    : `DESBORDE ${entry.desbordeSegundos.toFixed(2)} s`;
  console.log(
    `  [ventana] ${ACTS[key].title}: ${window.etiqueta} · inicio ${entry.inicioReal.toFixed(
      2
    )} s · fin ${entry.finReal.toFixed(2)} s · ${estado}`
  );
  return entry;
}

// ───────────────────────────────────────────────────────────────────── actos

async function act1(browser) {
  console.log(`\n${ACTS.A1.title} (presupuesto ≤ ${ACT_BUDGET.A1} s)`);
  const { context, page } = await newPage(browser);

  await step("A1", "abrir /login · 3 accesos demo", async () => {
    await openLogin(page);
    const buttons = page.locator(`${DEMO_SECTION} button`);
    await buttons.first().waitFor({ timeout: NAV_TIMEOUT });
    const count = await buttons.count();
    signal("A1: /login ofrece los 3 accesos demo", count === 3, `encontrados: ${count}`);
    assert.equal(count, 3, `se esperaban 3 accesos demo y hay ${count}`);
    await shot(page, "01-login.png");
    return { demoButtons: count };
  });

  await step("A1", "login demo · Líder de Entidad → /entidades", async () => {
    await enterAs(page, "Líder de Entidad", { open: false });
    await page.waitForURL((url) => url.pathname === "/entidades", { timeout: NAV_TIMEOUT });
    await page
      .getByRole("heading", { name: /Fábrica autónoma de escenarios/i })
      .waitFor({ timeout: NAV_TIMEOUT });
    signal("A1: el rol Líder de Entidad aterriza en /entidades", true, page.url());
    return { url: page.url() };
  });

  await step("A1", "modo URL oficial + URL de Hábitat", async () => {
    const radio = page.getByRole("radio", { name: "URL oficial", exact: true });
    await radio.waitFor({ timeout: NAV_TIMEOUT });
    await radio.click();
    await page.waitForFunction(
      () =>
        [...document.querySelectorAll('[role="radio"]')].some(
          (node) =>
            (node.textContent ?? "").trim() === "URL oficial" &&
            node.getAttribute("aria-checked") === "true"
        ),
      undefined,
      { timeout: 15_000 }
    );

    const input = page.locator("#source-url");
    await input.waitFor({ timeout: NAV_TIMEOUT });
    await input.fill(HABITAT_URL);
    assert.equal(
      (await input.inputValue()).trim(),
      HABITAT_URL,
      "la URL oficial no quedó escrita en el campo"
    );
    return { mode: "url", url: HABITAT_URL };
  });

  await step("A1", "generar borrador (Firecrawl) · 3 puntos", async () => {
    const responsePromise = page.waitForResponse(
      (response) =>
        new URL(response.url()).pathname === "/api/scenarios/generate" &&
        response.request().method() === "POST",
      { timeout: DRAFT_TIMEOUT }
    );
    await page.getByRole("button", { name: /Generar borrador de escenario/i }).click();
    const response = await responsePromise;
    const payload = await response.json().catch(() => null);
    assert.ok(
      response.status() >= 200 && response.status() < 300,
      `POST /api/scenarios/generate respondió ${response.status()} (${await visibleText(page, 200)})`
    );

    let origin = payload?.sourceMode ?? null;
    try {
      await page.waitForSelector("#draft-title", { timeout: 45_000 });
      const points = page.locator('input[id^="protocol-point-"]');
      await points.first().waitFor({ timeout: 20_000 });
      const count = await points.count();
      signal("A1: el borrador trae 3 puntos de protocolo", count === 3, `puntos: ${count}`);
      assert.equal(
        count,
        3,
        `el borrador debe traer 3 puntos de protocolo y trajo ${count}`
      );
      for (let index = 0; index < count; index += 1) {
        const value = (await points.nth(index).inputValue()).trim();
        assert.ok(value.length > 0, `el punto ${index + 1} del borrador llegó vacío`);
      }
      const badge = await page.getByText(/^Origen: /).first().innerText();
      const badgeOrigin = badge.replace(/\s+/g, " ").trim().replace(/^Origen:\s*/, "");
      if (badgeOrigin) origin = badgeOrigin;
      signal("A1: el borrador declara su origen", Boolean(origin), `Origen: ${origin}`);
      await shot(page, "02-acto1-borrador.png");
    } catch (error) {
      const alert = await page
        .locator('[role="alert"]')
        .first()
        .innerText()
        .catch(() => "(sin alerta visible)");
      throw new Error(`${describe(error)} | alerta: ${alert.replace(/\s+/g, " ").trim()}`);
    }

    ids.draftOrigin = origin;
    if (origin !== "firecrawl") {
      deployNotes.push(
        `Acto 1: el borrador llegó con origen "${origin}" y no "firecrawl" (Firecrawl o Gemini degradaron a respaldo en esta corrida).`
      );
    }
    return { status: response.status(), sourceMode: origin, points: 3 };
  });

  await step("A1", "publicar escenario + confirmación", async () => {
    const title = (await page.locator("#draft-title").inputValue()).trim();
    assert.ok(title.length > 0, "el borrador llegó sin título");
    ids.scenarioTitle = title;

    const responsePromise = page.waitForResponse(
      (response) =>
        new URL(response.url()).pathname === "/api/scenarios" &&
        response.request().method() === "POST",
      { timeout: PUBLISH_TIMEOUT }
    );
    await page.getByRole("button", { name: /Publicar escenario/i }).click();
    const response = await responsePromise;
    // La API de publicación responde 201 Created (src/app/api/scenarios/route.ts).
    assert.ok(
      response.status() >= 200 && response.status() < 300,
      `POST /api/scenarios respondió ${response.status()} (${await visibleText(page, 200)})`
    );
    const payload = await response.json().catch(() => null);
    ids.scenarioId = payload?.scenario?.id ?? null;
    const persistedIn = payload?.persistedIn ?? null;
    ids.scenarioPersistedIn = persistedIn;
    assert.ok(ids.scenarioId, "la respuesta de publicación no trae el id del escenario");

    const confirmation = page.getByText(
      /publicado en PostgreSQL|guardado solo en memoria/i
    );
    await confirmation.first().waitFor({ timeout: 30_000 });
    const confirmationText = (await confirmation.first().innerText())
      .replace(/\s+/g, " ")
      .trim();
    signal(
      "A1: la publicación se confirma en pantalla",
      confirmationText.length > 0,
      confirmationText
    );
    if (persistedIn && persistedIn !== "database") {
      deployNotes.push(
        `Acto 1: el escenario quedó "${persistedIn}" y no en la base (persistedIn).`
      );
    }

    await shot(page, "03-acto1-publicado.png");
    return {
      title,
      scenarioId: ids.scenarioId,
      persistedIn: ids.scenarioPersistedIn,
      confirmation: confirmationText,
    };
  });

  await context.close();
}

async function act2(browser) {
  console.log(`\n${ACTS.A2.title} (presupuesto ≤ ${ACT_BUDGET.A2} s)`);
  const { context, page } = await newPage(browser);

  await step("A2", "login demo · Servidor Público → /", async () => {
    await enterAs(page, "Servidor Público");
    await page.waitForURL((url) => url.pathname === "/", { timeout: NAV_TIMEOUT });
    await page.waitForSelector("#personal-progress-title", { timeout: NAV_TIMEOUT });
    await page.waitForSelector("#server-turn", { timeout: NAV_TIMEOUT });
    await waitForTranscript(page, 1, 30_000);
    signal("A2: el rol Servidor Público aterriza en la cabina /", true, page.url());
    return { url: page.url() };
  });

  let turnsWithReply = 0;
  for (let index = 0; index < TURNS.length; index += 1) {
    const turn = index + 1;
    await step("A2", `turno ${turn} por teclado + respuesta del ciudadano`, async () => {
      const input = page.locator("#server-turn");
      await input.click();
      await input.fill(TURNS[index]);
      const responsePromise = page.waitForResponse(
        (response) =>
          new URL(response.url()).pathname === "/api/chat" &&
          response.request().method() === "POST",
        { timeout: CHAT_TIMEOUT }
      );
      await page.getByRole("button", { name: "Enviar", exact: true }).click();
      const response = await responsePromise;
      assert.equal(
        response.status(),
        200,
        `POST /api/chat respondió ${response.status()} en el turno ${turn}`
      );
      const children = await waitForTranscript(page, 1 + 2 * turn);
      const reply = await lastCitizenText(page);
      assert.ok(reply.length > 0, `el ciudadano no respondió en el turno ${turn}`);
      turnsWithReply += 1;
      return { status: response.status(), children, reply: reply.slice(0, 160) };
    });
  }
  signal(
    `A2: los ${TURNS.length} turnos reciben respuesta del ciudadano`,
    turnsWithReply === TURNS.length,
    `${turnsWithReply}/${TURNS.length}`
  );

  await step("A2", `captura de los ${TURNS.length} turnos`, async () => {
    await shot(page, "04-acto2-turnos.png");
    return { transcript: await lastCitizenText(page) };
  });

  await step("A2", "Finalizar y Evaluar + reporte de 4 ejes", async () => {
    const responsePromise = page.waitForResponse(
      (response) =>
        new URL(response.url()).pathname === "/api/evaluate" &&
        response.request().method() === "POST",
      { timeout: EVAL_TIMEOUT }
    );
    await page.getByRole("button", { name: /Finalizar y Evaluar/i }).click();
    const response = await responsePromise;
    assert.ok(
      response.status() >= 200 && response.status() < 300,
      `POST /api/evaluate respondió ${response.status()} (${await visibleText(page, 200)})`
    );
    const payload = await response.json().catch(() => null);
    ids.sessionId = payload?.sessionId ?? null;
    signal(
      "A2: /api/evaluate devuelve sessionId",
      Boolean(ids.sessionId),
      ids.sessionId ?? "(sin sessionId)"
    );

    await page
      .getByText("Resultado de tu micro-práctica", { exact: false })
      .first()
      .waitFor({ timeout: 60_000 });
    await page.getByText("Puntaje global", { exact: false }).first().waitFor({
      timeout: 30_000,
    });
    const axes = await page
      .locator("p", { hasText: /^Eje (Contener|Hacer|Reaccionar|Solucionar)$/ })
      .count();
    signal("A2: el reporte muestra los 4 ejes del Modelo de Servicio", axes === 4, `ejes: ${axes}`);
    assert.equal(axes, 4, `el reporte debe mostrar 4 ejes y muestra ${axes}`);

    // El reporte anima sus cifras: se espera el valor final antes de capturar y
    // se contrasta con el puntaje que devolvió /api/evaluate.
    const expectedScore =
      payload?.overallScore != null ? Number(payload.overallScore).toFixed(1) : null;
    if (expectedScore) {
      await page.waitForFunction(
        (expected) => {
          const label = [...document.querySelectorAll("p")].find(
            (node) => (node.textContent ?? "").trim().toLowerCase() === "puntaje global"
          );
          const value = label?.parentElement?.querySelector("p.tabular-nums");
          return Boolean(value && (value.textContent ?? "").trim().startsWith(expected));
        },
        expectedScore,
        { timeout: 20_000 }
      );
    }
    await waitForStableText(page);
    const shownScore = await readGlobalScore(page);
    signal(
      "A2: el puntaje del reporte coincide con /api/evaluate",
      Boolean(expectedScore) && Boolean(shownScore) && shownScore.startsWith(expectedScore),
      `reporte: ${shownScore ?? "—"} · API: ${expectedScore ?? "—"}`
    );

    // Píldora de nivel: "Nivel superado (≥ 8.0)" o "Faltan X pts · Reintentar nivel".
    // Se registra para no depender de la captura, que se sobrescribe entre corridas.
    const levelText = (
      await page
        .getByText(/Nivel superado|Faltan \d+(?:[.,]\d+)? pts/i)
        .first()
        .innerText()
        .catch(() => "")
    )
      .replace(/\s+/g, " ")
      .trim();
    signal(
      "A2: el reporte indica el estado del nivel",
      levelText.length > 0,
      levelText || "sin píldora de nivel"
    );

    await shot(page, "05-acto2-reporte.png");
    return {
      status: response.status(),
      sessionId: ids.sessionId,
      axes,
      overallScore: payload?.overallScore ?? null,
      shownScore,
      levelText,
    };
  });

  await context.close();
}

async function act3(browser) {
  console.log(`\n${ACTS.A3.title} (presupuesto ≤ ${ACT_BUDGET.A3} s)`);
  const { context, page } = await newPage(browser);

  await step("A3", "login demo · Alcaldía → /impacto", async () => {
    await enterAs(page, "Alcaldía");
    await page.waitForURL((url) => url.pathname === "/impacto", { timeout: NAV_TIMEOUT });
    await page
      .getByRole("heading", { name: /Impacto y brechas de confianza/i })
      .waitFor({ timeout: NAV_TIMEOUT });
    await page.getByText("Última práctica registrada").first().waitFor({
      timeout: NAV_TIMEOUT,
    });
    await page.getByText(/^Actualizado /).first().waitFor({ timeout: NAV_TIMEOUT });
    signal("A3: el rol Alcaldía aterriza en /impacto", true, page.url());
    return { url: page.url() };
  });

  await step("A3", "la práctica evaluada es la última del tablero", async () => {
    const dashboard = await page.evaluate(async () => {
      const response = await fetch("/api/dashboard", { cache: "no-store" });
      return { status: response.status, body: await response.json().catch(() => null) };
    });
    assert.equal(dashboard.status, 200, `GET /api/dashboard respondió ${dashboard.status}`);
    const latest = dashboard.body?.latestPractice ?? null;
    assert.ok(latest, "el tablero no expone latestPractice");
    ids.latestPracticeSessionId = latest.sessionId ?? null;
    ids.latestPracticeScenarioTitle = latest.scenarioTitle ?? null;

    const bySession = Boolean(ids.sessionId) && latest.sessionId === ids.sessionId;
    const ageSeconds = latest.createdAt
      ? Math.round((Date.now() - Date.parse(latest.createdAt)) / 1000)
      : null;
    const fresh = ageSeconds !== null && ageSeconds >= 0 && ageSeconds <= 300;
    const byTitleFallback = !bySession && fresh && Boolean(latest.scenarioTitle);

    signal(
      "A3: la última práctica del tablero es la evaluada en el acto 2",
      bySession || byTitleFallback,
      bySession
        ? `sessionId ${latest.sessionId}`
        : `respaldo por título/frescura: "${latest.scenarioTitle}" (${ageSeconds} s)`
    );
    assert.ok(
      bySession || byTitleFallback,
      `la última práctica del tablero no es la evaluada en el acto 2 ` +
        `(tablero: ${latest.sessionId} "${latest.scenarioTitle}" · acto 2: ${ids.sessionId} · ` +
        `antigüedad: ${ageSeconds} s)`
    );

    const card = await latestPracticeCardText(page);
    if (card) {
      assert.ok(
        card.toLowerCase().includes(String(latest.scenarioTitle).slice(0, 24).toLowerCase()),
        `la tarjeta visible no muestra el escenario de la última práctica: "${card}"`
      );
    }

    return {
      matchedBy: bySession ? "sessionId" : "título + frescura",
      latestSessionId: latest.sessionId,
      sessionId: ids.sessionId,
      scenarioTitle: latest.scenarioTitle,
      overallScore: latest.overallScore ?? null,
      createdAt: latest.createdAt ?? null,
      ageSeconds,
      card,
    };
  });

  await step("A3", "actualizar sin caché · GET /api/dashboard no-store", async () => {
    const button = page.getByRole("button", { name: /Actualizar/i }).first();
    await button.waitFor({ timeout: 15_000 });
    const label = (await button.innerText()).replace(/\s+/g, " ").trim();

    const responsePromise = waitForDashboardResponse(page, 60_000);
    await button.click();
    const response = await responsePromise;
    assert.equal(response.status(), 200, `el botón provocó ${response.status()}`);
    const cacheControl = response.headers()["cache-control"] ?? null;
    signal(
      "A3: la relectura del tablero llega sin caché",
      /no-store/i.test(String(cacheControl)),
      `Cache-Control: ${cacheControl}`
    );
    assert.match(
      String(cacheControl),
      /no-store/i,
      `la relectura del tablero no llegó sin caché: "${cacheControl}"`
    );
    const payload = await response.json().catch(() => null);

    // La lectura manual termina cuando el botón vuelve a estar habilitado.
    await page.waitForFunction(
      () => {
        const node = [...document.querySelectorAll("button")].find((candidate) =>
          /Actualizar/i.test(candidate.textContent ?? "")
        );
        return Boolean(node && !node.disabled);
      },
      undefined,
      { timeout: 60_000 }
    );
    await page.getByText(/^Actualizado /).first().waitFor({ timeout: NAV_TIMEOUT });

    const after = await latestPracticeCardText(page);
    assert.ok(
      after === null ||
        after
          .toLowerCase()
          .includes(String(ids.latestPracticeScenarioTitle ?? "").slice(0, 24).toLowerCase()),
      `tras actualizar, la tarjeta cambió a otra práctica: "${after}"`
    );

    await waitForStableText(page);
    await shot(page, "06-acto3-tablero.png");
    if (label && label !== "Actualizar sin caché") {
      deployNotes.push(
        `Acto 3: el botón de actualización se llama "${label}" (la issue #14 espera «Actualizar sin caché»).`
      );
    }
    return {
      label,
      cacheControl,
      status: response.status(),
      totalSessions: payload?.kpis?.totalSessions ?? null,
      card: after,
    };
  });

  await context.close();
}

// ──────────────────────────────────────────────────────────────────── reporte

function actSeconds(act) {
  const total = steps
    .filter((entry) => entry.act === act)
    .reduce((sum, entry) => sum + entry.seconds, 0);
  return Math.round(total * 100) / 100;
}

function printTable(verdict, reasons, { conVeredicto = true } = {}) {
  const widthAct = 22;
  const widthStep = 50;
  const line = (left, middle, right) =>
    `${left.padEnd(widthAct)} ${middle.padEnd(widthStep)} ${right.padStart(8)}`;

  console.log(`\n${"=".repeat(86)}`);
  console.log(line("ACTO", "PASO", "SEGUNDOS"));
  console.log("-".repeat(86));
  for (const [key, config] of Object.entries(ACTS)) {
    const own = steps.filter((entry) => entry.act === key);
    if (own.length === 0) continue;
    for (const entry of own) {
      const name = entry.ok ? entry.name : `${entry.name}  [FALLA]`;
      console.log(
        line(config.title.slice(0, widthAct), name.slice(0, widthStep), entry.seconds.toFixed(2))
      );
    }
    const used = actSeconds(key);
    const over = used > ACT_BUDGET[key] ? "  EXCEDE" : "";
    console.log(
      `${" ".repeat(widthAct + 1)}subtotal ${used.toFixed(2)} s (presupuesto ≤ ${ACT_BUDGET[key]} s)${over}`
    );
    console.log("-".repeat(86));
  }
  const sum = Math.round((actSeconds("A1") + actSeconds("A2") + actSeconds("A3")) * 100) / 100;
  console.log(line("SUMA DE ACTOS", `presupuesto ≤ ${SUM_ACT_BUDGET} s`, sum.toFixed(2)));
  console.log(
    line(
      "TOTAL CON CIERRE",
      `suma + ${CLOSING_SECONDS} s hablados (objetivo ≤ ${TOTAL_TARGET} s)`,
      (sum + CLOSING_SECONDS).toFixed(2)
    )
  );
  console.log("=".repeat(86));
  if (conVeredicto) {
    console.log(`VEREDICTO: ${verdict}`);
    for (const reason of reasons) {
      console.log(`  - ${reason}`);
    }
  }
}

/**
 * Tabla del modo narrado: la ventana del guion contra los tiempos reales.
 * `desborde` es lo que el acto se pasó del final de su ventana (0,00 si entró).
 */
function printPacedTable(actos, totalSegundos, verdict, reasons) {
  const widthAct = 26;
  const widthWin = 14;
  const cell = (value, width) => String(value).padStart(width);
  const row = (act, win, inicio, fin, desborde, estado) =>
    `${act.padEnd(widthAct)} ${win.padEnd(widthWin)} ${cell(inicio, 11)} ${cell(
      fin,
      11
    )} ${cell(desborde, 10)}  ${estado}`;

  console.log(`\n${"=".repeat(96)}`);
  console.log(row("ACTO", "VENTANA", "INICIO REAL", "FIN REAL", "DESBORDE", "ESTADO"));
  console.log("-".repeat(96));

  for (const [key, config] of Object.entries(ACTS)) {
    const window = PACED_WINDOWS[key];
    const entry = actos[key];
    if (!entry) {
      console.log(
        row(config.title.slice(0, widthAct), window.etiqueta, "—", "—", "—", "NO EJECUTADO")
      );
      continue;
    }
    const fmt = (value) => `${value.toFixed(2)} s`;
    let estadoLabel = "DESBORDE";
    if (entry.dentroDeVentana) estadoLabel = "DENTRO";
    else if (entry.estado === "falla") estadoLabel = "FALLA";
    console.log(
      row(
        config.title.slice(0, widthAct),
        window.etiqueta,
        fmt(entry.inicioReal),
        fmt(entry.finReal),
        fmt(entry.desbordeSegundos),
        estadoLabel
      )
    );
  }

  console.log("-".repeat(96));
  const total = totalSegundos == null ? null : Number(totalSegundos);
  const totalText = total == null ? "—" : `${total.toFixed(2)} s`;
  let totalEstado = "";
  if (total != null) {
    totalEstado =
      total <= PACED_TOTAL_LIMIT ? `≤ ${PACED_TOTAL_LIMIT} s` : `> ${PACED_TOTAL_LIMIT} s`;
  }
  console.log(
    row("CIERRE · TOTAL", `hasta ${PACED_CLOSING_UNTIL} s`, "", totalText, "", totalEstado).trimEnd()
  );
  console.log("=".repeat(96));
  console.log(`VEREDICTO: ${verdict}`);
  for (const reason of reasons) {
    console.log(`  - ${reason}`);
  }
}

// ─────────────────────────────────────────────────────────────────────── main

async function main() {
  console.log(`Ensayo cronometrado de la demo ConfIA contra ${BASE_URL}`);
  console.log(
    `Viewport ${VIEWPORT.width}×${VIEWPORT.height} @${DEVICE_SCALE_FACTOR}x · ` +
      `${HEADLESS ? "headless" : "Edge visible"} · presupuesto actos ≤ ${SUM_ACT_BUDGET} s + ${CLOSING_SECONDS} s = ${TOTAL_TARGET} s`
  );
  console.log(
    `Artefactos: ${path.relative(process.cwd(), ARTIFACTS_DIR) || "."}/ · corrida ${runId} ` +
      "(esta corrida escribe en la base de la demo)\n"
  );

  let browser = null;
  let label = null;
  let launchHeadless = HEADLESS;
  let runError = null;

  if (PACED) {
    console.log(
      "Modo narrado · ventanas " +
        Object.values(PACED_WINDOWS)
          .map((window) => window.etiqueta)
          .join(" · ") +
        ` · cierre hasta ${PACED_CLOSING_UNTIL} s\n`
    );
    await startNarration();
    paced.narracion = await readNarrationMeta();
    if (paced.narracion.segundos !== null) {
      console.log(
        `  [audio] narración de ${paced.narracion.segundos.toFixed(2)} s ` +
          `(${paced.narracion.escenas.length} líneas): después de eso el compás es silencio\n`
      );
    }
  }

  await step("A0", "lanzar Edge", async () => {
    const launched = await launchEdge();
    browser = launched.browser;
    label = launched.label;
    launchHeadless = launched.headless;
    if (launched.note) deployNotes.push(launched.note);
    return { browser: launched.label, headless: launched.headless };
  }).catch((error) => {
    runError = error;
  });

  if (browser) {
    console.log(`Navegador: ${label}${launchHeadless ? " · headless" : " · visible"}\n`);
    try {
      if (PACED) {
        await runPacedAct("A1", () => act1(browser));
        await runPacedAct("A2", () => act2(browser));
        await runPacedAct("A3", () => act3(browser));
      } else {
        await act1(browser);
        await act2(browser);
        await act3(browser);
      }
    } catch (error) {
      runError = error;
    } finally {
      await browser.close().catch(() => {});
    }
  }

  if (PACED) {
    // El cierre del guion llega hasta 2:18: el ensayo termina a los 138 s.
    if (!runError) await waitUntilSeconds(PACED_CLOSING_UNTIL);
    paced.totalSegundos = elapsedSeconds();
    stopNarration();
  }

  const finishedAt = new Date();
  const wallSeconds = seconds(performance.now() - t0);
  const sumActs =
    Math.round((actSeconds("A1") + actSeconds("A2") + actSeconds("A3")) * 100) / 100;
  const failed = steps.filter((entry) => !entry.ok).length;
  const allSignals = signals.length > 0 && signals.every((entry) => entry.presente);
  const actsOverBudget = Object.keys(ACTS).filter(
    (key) => actSeconds(key) > ACT_BUDGET[key]
  );

  const reasons = [];
  let verdict;
  if (runError || failed > 0 || !allSignals) {
    verdict = "NO PASA";
    if (runError) reasons.push(`Error: ${describe(runError)}`);
    for (const entry of steps.filter((item) => !item.ok)) {
      reasons.push(`Paso fallido: ${entry.name} — ${entry.error}`);
    }
    for (const entry of signals.filter((item) => !item.presente)) {
      const detail = entry.detalle ? ` (${entry.detalle})` : "";
      reasons.push(`Señal ausente: ${entry.señal}${detail}`);
    }
  } else if (PACED && !paced.audio) {
    // Un ensayo narrado sin compás de audio no mide el ritmo: el veredicto no
    // puede ser PASA aunque los actos caigan por casualidad en sus ventanas.
    verdict = "NO PASA";
    reasons.push(
      `Sin compás de audio en modo narrado (${paced.audioDetalle ?? "ffplay no arrancó"})`
    );
  } else if (PACED) {
    // Veredicto del ensayo narrado: cada acto debe terminar dentro de su ventana
    // y el total no puede pasar de 140 s (el video dura 2:20).
    const totalPaced = paced.totalSegundos ?? elapsedSeconds();
    const desbordados = Object.entries(paced.actos).filter(
      ([, entry]) => !entry.dentroDeVentana
    );
    if (desbordados.length > 0) {
      verdict = "LENTO";
      for (const [key, entry] of desbordados) {
        reasons.push(
          `${ACTS[key].title}: fin ${entry.finReal.toFixed(2)} s, ` +
            `${entry.desbordeSegundos.toFixed(2)} s después de la ventana ${entry.ventanaSegundos.etiqueta}`
        );
      }
    } else if (totalPaced > PACED_TOTAL_LIMIT) {
      verdict = "LENTO";
      reasons.push(`El total ${totalPaced.toFixed(2)} s supera el tope de ${PACED_TOTAL_LIMIT} s`);
    } else {
      verdict = "PASA";
      reasons.push(
        `Los 3 actos terminaron dentro de su ventana y el total ${totalPaced.toFixed(2)} s ≤ ${PACED_TOTAL_LIMIT} s.`
      );
    }
  } else if (actsOverBudget.length > 0 || sumActs > SUM_ACT_BUDGET) {
    verdict = "LENTO";
    for (const key of actsOverBudget) {
      reasons.push(
        `${ACTS[key].title}: ${actSeconds(key).toFixed(2)} s supera el presupuesto de ${ACT_BUDGET[key]} s`
      );
    }
    if (sumActs > SUM_ACT_BUDGET) {
      reasons.push(
        `La suma de actos ${sumActs.toFixed(2)} s supera el presupuesto de ${SUM_ACT_BUDGET} s`
      );
    }
  } else {
    verdict = "PASA";
    reasons.push(
      `Los 3 actos dentro de presupuesto (${sumActs.toFixed(2)} s ≤ ${SUM_ACT_BUDGET} s) y todas las señales presentes.`
    );
  }

  if (PACED) {
    console.log("Detalle por paso (referencia; el veredicto narrado usa las ventanas):");
    printTable(null, [], { conVeredicto: false });
    if (paced.narracion.segundos !== null && paced.actos.A3) {
      const gap = Math.round((paced.actos.A3.inicioReal - paced.narracion.segundos) * 100) / 100;
      console.log(
        gap >= 0
          ? `Narración: ${paced.narracion.segundos.toFixed(2)} s · el acto 3 arranca a los ` +
              `${paced.actos.A3.inicioReal.toFixed(2)} s → ${gap.toFixed(2)} s sin voz ` +
              "(el video los cubre con música y animación)."
          : `Narración: ${paced.narracion.segundos.toFixed(2)} s · sigue sonando durante el ` +
              `acto 3 (arranca a los ${paced.actos.A3.inicioReal.toFixed(2)} s).`
      );
    }
    printPacedTable(paced.actos, paced.totalSegundos, verdict, reasons);
  } else {
    printTable(verdict, reasons);
  }

  const summary = {
    runId,
    baseUrl: BASE_URL,
    navegador: label,
    headless: launchHeadless,
    deviceScaleFactor: DEVICE_SCALE_FACTOR,
    viewport: `${VIEWPORT.width}x${VIEWPORT.height}`,
    presupuestoSegundos: {
      actos: ACT_BUDGET,
      sumaActos: SUM_ACT_BUDGET,
      cierreHablado: CLOSING_SECONDS,
      total: TOTAL_TARGET,
    },
    ...(PACED
      ? {
          modo: "narrado",
          ventanas: {
            reloj: "ffplay · narracion-completa.mp3",
            archivoNarracion: path
              .relative(process.cwd(), NARRATION_FILE)
              .split(path.sep)
              .join("/"),
            audio: paced.audio,
            audioDetalle: paced.audioDetalle,
            arranqueAudioMs: paced.arranqueMs,
            narracionSegundos: paced.narracion.segundos,
            lineasNarracion: paced.narracion.escenas.length,
            narracionTerminaAntesDelActo3Segundos:
              paced.narracion.segundos !== null && paced.actos.A3
                ? Math.round(
                    (paced.actos.A3.inicioReal - paced.narracion.segundos) * 100
                  ) / 100
                : null,
            cierreHastaSegundos: PACED_CLOSING_UNTIL,
            limiteTotalSegundos: PACED_TOTAL_LIMIT,
            totalSegundos: paced.totalSegundos,
            actos: paced.actos,
          },
        }
      : {}),
    veredicto: verdict,
    motivos: reasons,
    resultado: runError ? "falla" : "ok",
    inicio: runStartedAt.toISOString(),
    fin: finishedAt.toISOString(),
    sumaActosSegundos: sumActs,
    totalConCierreSegundos: Math.round((sumActs + CLOSING_SECONDS) * 100) / 100,
    paredSegundos: wallSeconds,
    actos: Object.fromEntries(
      Object.entries(ACTS).map(([key, config]) => {
        const used = actSeconds(key);
        return [
          key,
          {
            titulo: config.title,
            presupuestoSegundos: ACT_BUDGET[key],
            segundos: used,
            dentroDelPresupuesto: used <= ACT_BUDGET[key],
            ...(PACED && paced.actos[key]
              ? {
                  ventanaSegundos: paced.actos[key].ventanaSegundos,
                  inicioReal: paced.actos[key].inicioReal,
                  finReal: paced.actos[key].finReal,
                  dentroDeVentana: paced.actos[key].dentroDeVentana,
                  desbordeSegundos: paced.actos[key].desbordeSegundos,
                }
              : {}),
            pasos: steps.filter((entry) => entry.act === key),
          },
        ];
      })
    ),
    pasos: steps,
    senales: signals,
    idsCreados: ids,
    capturas: screenshots,
    httpErrores: httpErrors,
    diferenciasDeployRepo: [...new Set(deployNotes)],
    error: runError ? describe(runError) : null,
  };

  await mkdir(ARTIFACTS_DIR, { recursive: true });
  const summaryFile = uniqueSummaryPath(ARTIFACTS_DIR, runId);
  await writeFile(summaryFile, `${JSON.stringify(summary, null, 2)}\n`, "utf8");
  console.log(
    `\nJSON: ${path.relative(process.cwd(), summaryFile).split(path.sep).join("/")}`
  );
  console.log(
    `Capturas: ${screenshots.length} en ${path.relative(process.cwd(), ARTIFACTS_DIR).split(path.sep).join("/")}/`
  );
  if (ids.scenarioId || ids.sessionId) {
    console.log(
      `Ids creados: escenario ${ids.scenarioId ?? "—"} (${ids.scenarioTitle ?? "—"}) · sesión ${ids.sessionId ?? "—"}`
    );
  }
  if (summary.diferenciasDeployRepo.length > 0) {
    console.log("\nDiferencias deploy↔repo observadas:");
    for (const note of summary.diferenciasDeployRepo) {
      console.log(`  - ${note}`);
    }
  }

  const exitCodes = { PASA: 0, LENTO: 1, "NO PASA": 2 };
  process.exitCode = exitCodes[verdict] ?? 2;
}

try {
  await main();
} catch (error) {
  stopNarration();
  console.error(error);
  process.exit(2);
}
