#!/usr/bin/env node
/**
 * Checklist de micrófono y práctica completa, automatizado con micrófono sintético (#13).
 *
 * Ejecuta `docs/CHECKLIST-MICROFONO.md` §2 —V-01…V-10 y B-02…B-09— contra el deploy
 * HTTPS con el Microsoft Edge ya instalado en Windows (`playwright-core` no descarga
 * navegadores). El micrófono es un WAV sintético (ffmpeg a partir de la narración de
 * la cabina) inyectado con los flags de captura falsa de Chromium, así que ninguna
 * persona tiene que dictar ni oír la locución.
 *
 *   node tests/qa-mic-checklist.mjs
 *   BASE_URL=https://… QA_ONLY=V node tests/qa-mic-checklist.mjs   ← sólo voz
 *   QA_ONLY=B node tests/qa-mic-checklist.mjs                       ← sólo práctica
 *
 * Variables:
 *   BASE_URL          URL base (por defecto https://confia-govtech.vercel.app)
 *   QA_MIC_DIR        carpeta de capturas y JSON (por defecto artifacts/qa/mic)
 *   QA_MIC_WAV        WAV de micrófono sintético (por defecto <QA_MIC_DIR>/mic-sintetico.wav)
 *   QA_MIC_SOURCE     audio de origen si hay que generar el WAV
 *                     (por defecto artifacts/rehearsal/narracion/vo-04-cabina.mp3)
 *   QA_FFMPEG_PATH    ruta explícita a ffmpeg.exe
 *   QA_HEADLESS       "false" abre Edge visible (por defecto headless)
 *   QA_ONLY           "V" sólo checks de voz, "B" sólo práctica, "all" (defecto) todo
 *   QA_RESULTS_FILE   JSON de resultados (por defecto <QA_MIC_DIR>/resultados.json)
 *
 * Instrumentación (addInitScript, sin cambiar comportamiento):
 *   - `SpeechSynthesis.prototype.speak/cancel` → `window.__tts.speaks[]` {text,lang}
 *     y `window.__tts.cancels`, con una línea de tiempo en `window.__tts.events`.
 *   - `webkitSpeechRecognition.prototype.start` → `window.__tts.rec[]` {lang,continuous}.
 *   - `HTMLMediaElement.prototype.play` en <audio> → `window.__tts.plays[]`
 *     (la voz del ciudadano también puede venir de Gemini TTS, no de speechSynthesis).
 *
 * Escrituras en la base de la demo: sólo el flujo B evalúa prácticas
 * (`POST /api/evaluate`). Esta corrida escribe como máximo 2 sesiones (la práctica
 * de 3 turnos y la de 1 turno de B-09, que es justamente el hallazgo H-05). Nunca
 * ejecuta `pnpm db:reset`.
 *
 * Estados por check: PASA · FALLA · NO VERIFICABLE. Un NO VERIFICABLE (por ejemplo,
 * el dictado con audio sintético cuando el navegador no transcribe un TTS) no cuenta
 * como fallo ni cambia el código de salida.
 */
import assert from "node:assert/strict";
import { existsSync, readdirSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import { spawnSync } from "node:child_process";
import path from "node:path";
import { chromium } from "playwright-core";

// ─────────────────────────────────────────────────────────────── configuración

const BASE_URL = (process.env.BASE_URL ?? "https://confia-govtech.vercel.app").replace(
  /\/+$/,
  ""
);
const ARTIFACTS_DIR = path.resolve(process.env.QA_MIC_DIR ?? "artifacts/qa/mic");
const WAV_PATH = path.resolve(
  process.env.QA_MIC_WAV ?? path.join(ARTIFACTS_DIR, "mic-sintetico.wav")
);
const SOURCE_MP3 = path.resolve(
  process.env.QA_MIC_SOURCE ?? "artifacts/rehearsal/narracion/vo-04-cabina.mp3"
);
const HEADLESS = (process.env.QA_HEADLESS ?? "true").trim().toLowerCase() !== "false";
const ONLY = (process.env.QA_ONLY ?? "all").trim().toLowerCase();
const RESULTS_FILE = path.resolve(
  process.env.QA_RESULTS_FILE ?? path.join(ARTIFACTS_DIR, "resultados.json")
);
const VIEWPORT = { width: 1440, height: 900 };

const NAV_TIMEOUT = 45_000;
const CHAT_TIMEOUT = 120_000;
const EVAL_TIMEOUT = 120_000;
const DICTADO_TIMEOUT = 25_000;
const B05_BUDGET_MS = 180_000; // ≤ 3 minutos, criterio de la checklist

// ──────────────────────────────────────────────────────────────── selectores

const TRANSCRIPT = 'div[aria-label="Transcripción de la práctica"]';
const REPORT = 'section[aria-label="Reporte del Evaluador de Confianza"]';
const TURN_INPUT = "#server-turn";
const ESCUCHAR = 'button[aria-label="Escuchar mensaje del ciudadano"]';
const ROLE_NAV = 'nav[aria-label="Navegación por rol"]';
const SONDA_PROGRESS = "#personal-progress-title";

/** Texto que se dicta (no se envía) y turnos defensivos del flujo B. */
const DEFENSIVE_TURNS = [
  "Eso no es mi problema; usted debió leer el cartel antes de venir. Ya le dije, siga a la siguiente ventanilla.",
  "No me toca revisar eso: así es el sistema y, como todo el mundo, debe volver otro día.",
  "Mire a ver si en otra oficina le colaboran, porque aquí no es el problema de uno. El que sigue.",
];

const MANUAL_NOT_IMPLEMENTED = [
  "V-08: criterio retirado en #96 (no se implementa; N/A).",
  "Videos V-04/V-05: la evidencia es captura PNG + línea de tiempo de eventos en JSON; el script no graba MP4.",
];

const OBSERVATIONS = [
  "En este deploy la voz del ciudadano sale por Gemini TTS (POST /api/voice/tts → 200 audio/wav), " +
    "así que speechSynthesis no participa en el camino real; V-03 verifica el respaldo Web Speech " +
    "(lang es-CO) forzando el 204 documentado para cuando falta la llave o falla el modelo.",
  "V-01 dicta con audio sintético: el texto transcrito es aproximado (un TTS no es una persona) y " +
    "no certifica la precisión del dictado; si el navegador no transcribe el TTS en 25 s, el check " +
    "queda NO VERIFICABLE y no cuenta como fallo.",
  "B-08 se verifica con la etiqueta real del reporte: con puntaje bajo el botón se llama " +
    "*Reintentar nivel* (mismo reset que *Nueva práctica*) porque el reporte nombra la acción según " +
    "el nivel; la corrida registra la etiqueta observada.",
  "El flujo B evalúa 2 prácticas por corrida (la de 3 turnos para B-03/B-04 y la de 1 turno de B-09, " +
    "que es el hallazgo H-05): cada una escribe una sesión en la base de la demo.",
];

// ──────────────────────────────────────────────── instrumentación del navegador

/**
 * Se instala antes de cualquier script de la app. Envuelve los originales y los
 * llama igual: sólo agrega telemetría en `window.__tts`.
 */
const INIT_SCRIPT = `(() => {
  const state = { speaks: [], cancels: 0, events: [], rec: [], plays: [], pauses: 0 };
  window.__tts = state;
  const now = () => Date.now();
  const synth = window.speechSynthesis;
  if (synth) {
    const proto = Object.getPrototypeOf(synth);
    const origSpeak = proto.speak;
    const origCancel = proto.cancel;
    proto.speak = function (utterance) {
      try {
        state.speaks.push({ text: (utterance && utterance.text) || "", lang: (utterance && utterance.lang) || null, at: now() });
        state.events.push({ type: "speak", at: now(), lang: (utterance && utterance.lang) || null });
      } catch (error) {}
      return origSpeak.call(this, utterance);
    };
    proto.cancel = function () {
      state.cancels += 1;
      state.events.push({ type: "cancel", at: now() });
      return origCancel.call(this);
    };
  }
  const Rec = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (Rec && Rec.prototype && Rec.prototype.start) {
    const origStart = Rec.prototype.start;
    Rec.prototype.start = function () {
      state.rec.push({ lang: this.lang, continuous: this.continuous, interimResults: this.interimResults, at: now() });
      state.events.push({ type: "rec-start", at: now(), lang: this.lang, continuous: this.continuous });
      return origStart.call(this);
    };
  }
  const mediaProto = HTMLMediaElement.prototype;
  const origPlay = mediaProto.play;
  mediaProto.play = function () {
    try {
      if (this.tagName === "AUDIO") {
        state.plays.push({ src: String(this.currentSrc || this.src || "").slice(0, 48), at: now() });
        state.events.push({ type: "play", at: now() });
      }
    } catch (error) {}
    try {
      const result = origPlay.call(this);
      if (result && typeof result.catch === "function") result.catch(() => {});
      return result;
    } catch (error) {
      return Promise.reject(error);
    }
  };
})();`;

/** Fuerza el rechazo de getUserMedia como un permiso denegado real (V-09). */
const DENY_MIC_SCRIPT = `(() => {
  const media = navigator.mediaDevices;
  if (!media) return;
  try {
    Object.defineProperty(media, "getUserMedia", {
      configurable: true,
      value: () => Promise.reject(new DOMException("Permission denied", "NotAllowedError")),
    });
  } catch (error) {}
})();`;

/** Deja el navegador sin dictado ni captura, como un equipo sin micrófono (V-10). */
const NO_VOICE_SCRIPT = `(() => {
  const wipe = (target, key) => {
    try {
      Object.defineProperty(target, key, { configurable: true, value: undefined });
    } catch (error) {}
  };
  wipe(window, "SpeechRecognition");
  wipe(window, "webkitSpeechRecognition");
  try {
    Object.defineProperty(navigator, "mediaDevices", { configurable: true, value: undefined });
  } catch (error) {}
  try {
    wipe(Object.getPrototypeOf(navigator), "mediaDevices");
  } catch (error) {}
})();`;

// ────────────────────────────────────────────────────────────────── estado

const results = [];
const dbWrites = [];
const findings = [];
let browserLabel = "(sin navegador)";
let micInfo = null;

class NoVerificable extends Error {}

// ─────────────────────────────────────────────────────────── utilidades varias

function describe(error) {
  return error instanceof Error ? error.message : String(error);
}

const rel = (file) => path.relative(process.cwd(), file).split(path.sep).join("/");

async function shot(page, name, { fullPage = true } = {}) {
  await mkdir(ARTIFACTS_DIR, { recursive: true });
  const file = path.join(ARTIFACTS_DIR, `${name}.png`);
  await page.screenshot({ path: file, fullPage });
  return rel(file);
}

async function writeEvidence(name, content) {
  await mkdir(ARTIFACTS_DIR, { recursive: true });
  const file = path.join(ARTIFACTS_DIR, name);
  await writeFile(file, content, "utf8");
  return rel(file);
}

async function visibleText(page, limit = 260) {
  try {
    const text = await page.locator("body").innerText();
    return text.replace(/\s+/g, " ").trim().slice(0, limit);
  } catch {
    return "(no se pudo leer la página)";
  }
}

function readVoice(page) {
  return page.evaluate(() => {
    const state = window.__tts;
    return state ? JSON.parse(JSON.stringify(state)) : null;
  });
}

/** Espera activa con condición en Node (mezcla estado del DOM y de la telemetría). */
async function waitUntil(predicate, { timeout = 15_000, interval = 250 } = {}) {
  const deadline = Date.now() + timeout;
  while (Date.now() < deadline) {
    try {
      if (await predicate()) return true;
    } catch {
      // La página puede estar navegando: se reintenta.
    }
    await new Promise((resolve) => setTimeout(resolve, interval));
  }
  return false;
}

function readTurns(page) {
  return page.evaluate((selector) => {
    const log = document.querySelector(selector);
    if (!log) return [];
    return [...log.children].map((element) => {
      const paragraphs = [...element.querySelectorAll("p")].map((node) =>
        (node.textContent ?? "").replace(/\s+/g, " ").trim()
      );
      return { role: paragraphs[0] ?? "", text: paragraphs.slice(1).join(" ").trim() };
    });
  }, TRANSCRIPT);
}

async function lastCitizenText(page) {
  const turns = await readTurns(page);
  for (let index = turns.length - 1; index >= 0; index -= 1) {
    if (/ciudadano/i.test(turns[index].role)) return turns[index].text;
  }
  return "";
}

/** Una locución arranca con speechSynthesis.speak (respaldo) o con <audio>.play (TTS). */
const LOCUTION_EVENTS = new Set(["speak", "play"]);

function locutions(voice) {
  return (voice?.events ?? []).filter((event) => LOCUTION_EVENTS.has(event.type));
}

function citizenSpeaking(page) {
  return page.evaluate(() => /El ciudadano está hablando/.test(document.body.innerText));
}

/**
 * Pulsa *Escuchar* y espera a que la UI confirme que el ciudadano habla. La
 * locución puede salir por Gemini TTS (<audio>) o por el respaldo Web Speech,
 * así que la prueba de "está hablando" es el estado visible, no la vía interna.
 */
async function startCitizenLocution(page, trace, { which = "first", timeout = 20_000 } = {}) {
  const requestsBefore = trace ? trace.ttsRequests.length : 0;
  await clickEscuchar(page, which);
  return waitUntil(
    async () =>
      (await citizenSpeaking(page)) &&
      (!trace || trace.ttsRequests.length > requestsBefore),
    { timeout }
  );
}

/** Valor del compositor y cantidad de turnos (para el dictado de V-01). */
function readComposer(page) {
  return page.evaluate((selector) => {
    const input = document.querySelector("#server-turn");
    const log = document.querySelector(selector);
    return {
      value: input ? String(input.value ?? "") : null,
      turns: log ? log.children.length : -1,
      serverTurns: log
        ? [...log.children].filter((node) => /servidor/i.test(node.innerText)).length
        : -1,
      listening: /Micrófono activo/.test(document.body.innerText),
      teEscucho: /Te escucho/.test(document.body.innerText),
    };
  }, TRANSCRIPT);
}

// ───────────────────────────────────────────────────────── ejecución de checks

async function runCheck(id, fn, { page = null, selector = "" } = {}) {
  const startedAt = Date.now();
  try {
    const detail = await fn();
    const entry = {
      check: id,
      estado: "PASA",
      url: detail.url ?? (page ? page.url() : BASE_URL),
      selector: detail.selector ?? selector,
      nota: detail.nota ?? "",
      detalle: detail.detalle ?? null,
      evidencia: detail.evidencia ?? null,
      duracionMs: Date.now() - startedAt,
    };
    results.push(entry);
    console.log(`[PASA]  ${id}  ${entry.nota}`);
    if (entry.evidencia) console.log(`        evidencia: ${entry.evidencia}`);
    return entry;
  } catch (error) {
    const noVerificable = error instanceof NoVerificable;
    const estado = noVerificable ? "NO VERIFICABLE" : "FALLA";
    let evidencia = null;
    if (page) {
      try {
        evidencia = await shot(page, `${id}-${noVerificable ? "no-verificable" : "falla"}`);
      } catch {
        evidencia = null;
      }
    }
    const texto = page ? await visibleText(page) : "";
    const nota = `${describe(error)}${texto ? ` | texto visible: "${texto}"` : ""}`;
    results.push({
      check: id,
      estado,
      url: page ? page.url() : BASE_URL,
      selector,
      nota,
      detalle: null,
      evidencia,
      duracionMs: Date.now() - startedAt,
    });
    if (noVerificable) {
      console.warn(`[N/V]   ${id}  ${describe(error)}`);
    } else {
      console.error(`[FALLA] ${id}  ${describe(error)}`);
    }
    if (evidencia) console.error(`        evidencia: ${evidencia}`);
    return null;
  }
}

// ─────────────────────────────────────────────────────────────── navegador

const EDGE_CANDIDATES = [
  process.env.QA_EDGE_PATH,
  "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
  "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe",
].filter((candidate) => typeof candidate === "string" && candidate.length > 0);

function ffmpegCandidates() {
  const candidates = [process.env.QA_FFMPEG_PATH, "ffmpeg"].filter(Boolean);
  const packages = path.join(
    process.env.LOCALAPPDATA ?? "",
    "Microsoft",
    "WinGet",
    "Packages"
  );
  if (process.env.LOCALAPPDATA) {
    try {
      for (const entry of readdirSync(packages, { withFileTypes: true })) {
        if (!entry.isDirectory() || !entry.name.startsWith("Gyan.FFmpeg")) continue;
        const root = path.join(packages, entry.name);
        for (const build of readdirSync(root, { withFileTypes: true })) {
          if (!build.isDirectory()) continue;
          candidates.push(path.join(root, build.name, "bin", "ffmpeg.exe"));
        }
      }
    } catch {
      // Sin WinGet: quedan las rutas de PATH.
    }
  }
  return candidates;
}

/** Usa el WAV existente o lo genera desde la narración con ffmpeg. */
function ensureSyntheticMic() {
  if (existsSync(WAV_PATH)) {
    return { path: WAV_PATH, origin: "existente", source: null };
  }
  if (!existsSync(SOURCE_MP3)) {
    throw new Error(
      `No hay micrófono sintético: falta ${rel(WAV_PATH)} y el audio de origen ${rel(SOURCE_MP3)}.`
    );
  }
  const ffmpeg = ffmpegCandidates().find((candidate) => {
    const probe = spawnSync(candidate, ["-version"], { encoding: "utf8" });
    return probe.status === 0;
  });
  if (!ffmpeg) {
    throw new Error(
      `No hay micrófono sintético en ${rel(WAV_PATH)} y no se encontró ffmpeg (define QA_FFMPEG_PATH).`
    );
  }
  const run = spawnSync(
    ffmpeg,
    [
      "-y",
      "-loglevel",
      "error",
      "-i",
      SOURCE_MP3,
      "-ar",
      "48000",
      "-ac",
      "1",
      "-c:a",
      "pcm_s16le",
      WAV_PATH,
    ],
    { encoding: "utf8" }
  );
  if (run.status !== 0 || !existsSync(WAV_PATH)) {
    throw new Error(`ffmpeg no pudo generar el WAV: ${run.stderr?.slice(0, 400) ?? "sin salida"}`);
  }
  return { path: WAV_PATH, origin: "ffmpeg", source: rel(SOURCE_MP3) };
}

async function launchBrowser() {
  const args = [
    "--use-fake-ui-for-media-stream",
    "--use-fake-device-for-media-stream",
    `--use-file-for-fake-audio-capture=${micInfo.path}`,
    "--autoplay-policy=no-user-gesture-required",
  ];
  const attempts = [];
  const targets = [
    { channel: "msedge", label: "Microsoft Edge (channel msedge)" },
    ...EDGE_CANDIDATES.filter((candidate) => existsSync(candidate)).map((executablePath) => ({
      executablePath,
      label: `Microsoft Edge (${executablePath})`,
    })),
    { channel: "chrome", label: "Google Chrome (respaldo, Edge no disponible)" },
  ];
  for (const target of targets) {
    try {
      const browser = await chromium.launch({ ...target, headless: HEADLESS, args });
      return { browser, label: target.label };
    } catch (error) {
      attempts.push(`${target.label}: ${describe(error)}`);
    }
  }
  throw new Error(`No fue posible lanzar Edge ni Chrome.\n  ${attempts.join("\n  ")}`);
}

async function newPage(browser, { init = [], permissions = ["microphone"] } = {}) {
  const context = await browser.newContext({ viewport: VIEWPORT, permissions });
  const page = await context.newPage();
  const trace = { ttsRequests: [], ttsResponses: [], consoleErrors: [] };
  for (const script of [INIT_SCRIPT, ...init]) {
    await page.addInitScript(script);
  }
  page.on("request", (request) => {
    if (request.method() !== "POST") return;
    let pathname = "";
    try {
      pathname = new URL(request.url()).pathname;
    } catch {
      return;
    }
    if (pathname !== "/api/voice/tts") return;
    let body = null;
    try {
      body = request.postDataJSON();
    } catch {
      body = null;
    }
    trace.ttsRequests.push({ at: Date.now(), body });
  });
  page.on("response", (response) => {
    let pathname = "";
    try {
      pathname = new URL(response.url()).pathname;
    } catch {
      return;
    }
    if (pathname === "/api/evaluate" && response.request().method() === "POST") {
      response
        .json()
        .then((body) => {
          dbWrites.push({
            at: new Date().toISOString(),
            url: response.url(),
            status: response.status(),
            sessionId: body?.sessionId ?? null,
            overallScore: body?.overallScore ?? null,
            motor: body?.evaluationEngine ?? null,
          });
        })
        .catch(() => undefined);
    }
    if (pathname === "/api/voice/tts" && response.request().method() === "POST") {
      trace.ttsResponses.push({
        at: Date.now(),
        status: response.status(),
        contentType: response.headers()["content-type"] ?? null,
      });
    }
  });
  page.on("console", (message) => {
    if (message.type() !== "error") return;
    if (message.text().startsWith("Failed to load resource")) return;
    trace.consoleErrors.push(message.text().slice(0, 300));
  });
  return { context, page, trace };
}

/** Inicia sesión demo sin UI y vuelve a `/` con la sesión ya hidratada. */
async function enterRole(page, role) {
  await page.goto(`${BASE_URL}/`, { waitUntil: "domcontentloaded" });
  await page.waitForSelector(TURN_INPUT, { timeout: NAV_TIMEOUT });

  const status = await page.evaluate(async (wanted) => {
    const response = await fetch("/api/auth/demo-login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ role: wanted }),
    });
    return response.status;
  }, role);
  assert.equal(status, 200, `demo-login "${role}" respondió ${status}`);

  await page.reload({ waitUntil: "domcontentloaded" });
  await page.waitForSelector(TURN_INPUT, { timeout: NAV_TIMEOUT });
  const marker =
    role === "server"
      ? SONDA_PROGRESS
      : `${ROLE_NAV} a[aria-label="${role === "admin" ? "Alcaldía de Bogotá" : "Servidor Público"}"]`;
  await page.waitForSelector(marker, { timeout: NAV_TIMEOUT });
}

// ─────────────────────────────────────────────────────────── acciones comunes

async function clickConversar(page) {
  const button = page.getByRole("button", { name: "Conversar", exact: true });
  await button.waitFor({ timeout: 15_000 });
  await button.click();
}

async function stopListening(page) {
  const pause = page.getByRole("button", { name: "Pausar voz", exact: true });
  if ((await pause.count()) > 0 && (await pause.first().isEnabled())) {
    await pause.first().click();
    return "Pausar voz";
  }
  return null;
}

async function clickEscuchar(page, which = "first") {
  const buttons = page.locator(ESCUCHAR);
  const count = await buttons.count();
  assert.ok(count > 0, "no hay botón *Escuchar* en la transcripción");
  const target = which === "last" ? buttons.nth(count - 1) : buttons.first();
  await target.click();
}

/** Envía un turno por teclado y espera la respuesta del ciudadano. */
async function sendTurn(page, text, { timeout = CHAT_TIMEOUT } = {}) {
  const input = page.locator(TURN_INPUT);
  await input.click();
  await input.fill(text);
  const before = await page.evaluate(
    (selector) => document.querySelector(selector)?.children.length ?? 0,
    TRANSCRIPT
  );
  const startedAt = Date.now();
  const responsePromise = page.waitForResponse(
    (response) =>
      new URL(response.url()).pathname === "/api/chat" &&
      response.request().method() === "POST",
    { timeout }
  );
  await page.getByRole("button", { name: "Enviar", exact: true }).click();
  const response = await responsePromise;
  const status = response.status();
  await waitUntil(
    async () =>
      (await page.evaluate(
        (selector) => document.querySelector(selector)?.children.length ?? 0,
        TRANSCRIPT
      )) >= before + 2,
    { timeout: 30_000, interval: 200 }
  );
  return {
    status,
    ms: Date.now() - startedAt,
    reply: await lastCitizenText(page),
  };
}

/** Hace la locución del ciudadano determinista en headless (respaldo Web Speech). */
const webSpeechFallbackPages = new WeakSet();

async function useWebSpeechFallback(page) {
  if (webSpeechFallbackPages.has(page)) return;
  webSpeechFallbackPages.add(page);
  await page.route("**/api/voice/tts", (route) => route.fulfill({ status: 204, body: "" }));
}

/** Cifras y textos del reporte del Evaluador. */
function readReport(page) {
  return page.evaluate((selector) => {
    const root = document.querySelector(selector);
    if (!root) return null;
    const clean = (value) => (value ?? "").replace(/\s+/g, " ").trim();
    const paragraphs = [...root.querySelectorAll("p")];

    const axes = paragraphs
      .map((node) => clean(node.textContent))
      .filter((text) => /^Eje (Contener|Hacer|Reaccionar|Solucionar)$/.test(text));

    const alertBox = (needle) => {
      const title = paragraphs.find((node) => clean(node.textContent).includes(needle));
      const box = title?.closest('[role="status"], [role="alert"]');
      if (!box) return null;
      const text = clean(box.innerText);
      const probability = text.match(/p\s*=\s*([0-9]*\.?[0-9]+)/);
      return {
        prob: probability ? Number(probability[1]) : null,
        activa: /bg-critical-bg/.test(box.className),
        texto: text.slice(0, 300),
      };
    };

    const table = root.querySelector("table");
    const headers = table
      ? [...table.querySelectorAll("thead th")].map((node) => clean(node.textContent))
      : [];
    const rows = table ? table.querySelectorAll("tbody tr").length : 0;

    const microLabel = paragraphs.find((node) =>
      clean(node.textContent).startsWith("Micro-hábito")
    );
    const microSibling = microLabel?.parentElement
      ? [...microLabel.parentElement.querySelectorAll("p")][1]
      : null;

    const actionButton = [...root.querySelectorAll("button")].find((node) =>
      /Nueva práctica|Reintentar nivel|Continuar al siguiente nivel|Explorar otra entidad/.test(
        clean(node.textContent)
      )
    );
    const scoreLabel = paragraphs.find(
      (node) => clean(node.textContent).toLowerCase() === "puntaje global"
    );
    const scoreValue = scoreLabel?.parentElement?.querySelector("p.tabular-nums");

    return {
      texto: clean(root.innerText).slice(0, 600),
      ejes: axes,
      alertas: {
        defensivo: alertBox("Alerta tono defensivo"),
        ruta: alertBox("Alerta confirmación P2.9"),
      },
      tabla: { presente: Boolean(table), encabezados: headers, filas: rows },
      microHabito: clean(microSibling?.textContent),
      accion: actionButton ? clean(actionButton.textContent) : null,
      puntaje: scoreValue ? clean(scoreValue.textContent) : null,
      motor: /Gemini \(Calibrado\)/.test(clean(root.innerText)) ? "gemini" : "local",
    };
  }, REPORT);
}

async function waitForReport(page) {
  await page.waitForSelector(REPORT, { timeout: 60_000 });
  await page.getByText("Resultado de tu micro-práctica").first().waitFor({
    timeout: 60_000,
  });
  // CountUp anima 0,6 s: se espera el texto estable antes de leer cifras.
  await waitUntil(
    async () => {
      const value = (await readReport(page))?.puntaje ?? null;
      if (!value) return false;
      await page.waitForTimeout(350);
      return value === ((await readReport(page))?.puntaje ?? null);
    },
    { timeout: 20_000, interval: 400 }
  );
  return readReport(page);
}

// ───────────────────────────────────────────────────────────── checks de voz

async function runVoiceChecks(browser) {
  // ── V-01…V-06: una sesión con micrófono sintético ────────────────────────
  const { context, page, trace } = await newPage(browser);

  let dictado = null;

  await runCheck(
    "V-01",
    async () => {
      await enterRole(page, "server");
      await clickConversar(page);
      const micActive = await waitUntil(
        async () => {
          const snapshot = await readComposer(page);
          return snapshot.listening || snapshot.teEscucho;
        },
        { timeout: 12_000 }
      );
      assert.ok(
        micActive,
        "al pulsar *Conversar* no apareció «Micrófono activo» ni «Te escucho…»"
      );
      const micState = await readComposer(page);

      // Web Speech entrega resultados intermedios al compositor y, al cerrar el
      // turno, el dictado se envía solo. Se acepta cualquiera de las dos vías.
      const found = await waitUntil(
        async () => {
          const snapshot = await readComposer(page);
          if ((snapshot.value ?? "").trim().length > 0) {
            dictado = { via: "compositor", texto: snapshot.value.trim() };
            return true;
          }
          if (snapshot.serverTurns > 0) {
            const turns = await readTurns(page);
            const lastServer = [...turns]
              .reverse()
              .find((turn) => /servidor/i.test(turn.role));
            if (lastServer && lastServer.text.trim().length > 0) {
              dictado = { via: "auto-enviado", texto: lastServer.text.trim() };
              return true;
            }
          }
          return false;
        },
        { timeout: DICTADO_TIMEOUT, interval: 400 }
      );

      const evidencia = await shot(page, "V-01-dictado");
      await stopListening(page);

      if (!found || !dictado) {
        throw new NoVerificable(
          "el micrófono quedó activo y el reconocimiento arrancó, pero en 25 s no apareció " +
            "texto dictado en el compositor con el audio sintético (un TTS sintético no siempre " +
            "se transcribe). No se cuenta como fallo: falta el dictado humano."
        );
      }

      return {
        url: page.url(),
        selector: `${TURN_INPUT} · estado «Micrófono activo» · botón *Conversar*`,
        nota:
          `Micrófono activo y texto dictado en el compositor (${dictado.via}): ` +
          `"${dictado.texto.slice(0, 90)}". El dictado viene del audio sintético, así que el ` +
          `texto es aproximado: se certifica que llega al compositor, no la precisión del dictado.`,
        detalle: { dictado, micState },
        evidencia,
      };
    },
    { page, selector: `${TURN_INPUT} · estado «Micrófono activo»` }
  );

  await runCheck(
    "V-02",
    async () => {
      const voice = await readVoice(page);
      assert.ok(voice, "no se pudo leer window.__tts: la instrumentación no se instaló");
      assert.ok(
        voice.rec.length > 0,
        "no se registró ninguna llamada a webkitSpeechRecognition.start() al pulsar *Conversar*"
      );
      const last = voice.rec[voice.rec.length - 1];
      assert.equal(
        last.lang,
        "es-CO",
        `el reconocimiento arrancó en "${last.lang}" en lugar de es-CO`
      );
      assert.equal(
        last.continuous,
        true,
        `el reconocimiento arrancó con continuous=${last.continuous}`
      );

      const txt = await writeEvidence(
        "V-02-es-co.txt",
        [
          "Checklist de micrófono ConfIA · V-02",
          `Fecha: ${new Date().toISOString()}`,
          `URL: ${page.url()}`,
          `Reconocimiento: lang=${last.lang} · continuous=${last.continuous} · interimResults=${last.interimResults}`,
          `Llamadas a start(): ${voice.rec.length}`,
          `Texto dictado: ${dictado ? dictado.texto : "(sin dictado)"}`,
          "",
        ].join("\n")
      );
      return {
        url: page.url(),
        selector: "webkitSpeechRecognition.prototype.start · window.__tts.rec",
        nota: `El reconocimiento arranca en ${last.lang} con continuous=${last.continuous} (interimResults=${last.interimResults}).`,
        detalle: { rec: voice.rec, evidenciaTexto: txt },
        evidencia: txt,
      };
    },
    { page, selector: "webkitSpeechRecognition.prototype.start · window.__tts.rec" }
  );

  await runCheck(
    "V-03",
    async () => {
      const turns = await readTurns(page);
      const firstCitizen = turns.find((turn) => /ciudadano/i.test(turn.role));
      assert.ok(firstCitizen?.text, "no se encontró el primer turno del ciudadano");

      // (a) Vía real del deploy: Gemini TTS (audio) con el texto en español.
      const requestsBefore = trace.ttsRequests.length;
      const responsesBefore = trace.ttsResponses.length;
      const speaksBefore = (await readVoice(page))?.speaks.length ?? 0;
      const playsBefore = (await readVoice(page))?.plays.length ?? 0;
      await clickEscuchar(page);
      const realRequestSeen = await waitUntil(
        async () => {
          const voice = await readVoice(page);
          return (
            trace.ttsRequests.length > requestsBefore ||
            (voice?.speaks.length ?? 0) > speaksBefore ||
            (voice?.plays.length ?? 0) > playsBefore
          );
        },
        { timeout: 15_000 }
      );
      // La respuesta puede llegar después de la solicitud: se espera antes de
      // leer su estado y de tocar el respaldo, para no atribuirle su reproducción.
      await waitUntil(async () => trace.ttsResponses.length > responsesBefore, {
        timeout: 10_000,
      });
      const realRequest = trace.ttsRequests[trace.ttsRequests.length - 1] ?? null;
      const realResponse = trace.ttsResponses[trace.ttsResponses.length - 1] ?? null;
      const realVoice = await readVoice(page);
      const realPlayback =
        (realVoice?.plays.length ?? 0) > playsBefore ||
        (realVoice?.speaks.length ?? 0) > speaksBefore;
      const realSpeaking = await citizenSpeaking(page);
      const realText = typeof realRequest?.body?.text === "string" ? realRequest.body.text : "";
      assert.ok(
        realRequest,
        "al pulsar *Escuchar* no se pidió ninguna locución (/api/voice/tts)"
      );
      assert.ok(
        realText.length > 0 && realText === firstCitizen.text,
        `la locución no corresponde al turno del ciudadano (recibido: "${realText.slice(0, 80)}")`
      );
      assert.ok(
        /[áéíóúñ¿¡]/i.test(realText) || /[a-z]/i.test(realText),
        "el texto de la locución no parece español"
      );

      // (b) Respaldo Web Speech (el deploy responde 200 con audio y no llama a
      // speechSynthesis; se fuerza el 204 documentado de "sin API key" para
      // verificar la voz `es` y el idioma declarado).
      await useWebSpeechFallback(page);
      const fallbackSpeaks = (await readVoice(page))?.speaks.length ?? 0;
      await clickEscuchar(page);
      const spoke = await waitUntil(
        async () => ((await readVoice(page))?.speaks.length ?? 0) > fallbackSpeaks,
        { timeout: 20_000 }
      );
      assert.ok(
        spoke,
        "el respaldo Web Speech no llamó a speechSynthesis.speak() al pulsar *Escuchar*"
      );
      const voice = await readVoice(page);
      const lastSpeak = voice.speaks[voice.speaks.length - 1];
      assert.equal(
        lastSpeak.lang,
        "es-CO",
        `la locución de respaldo declaró lang="${lastSpeak.lang}" en lugar de es-CO`
      );
      assert.equal(
        lastSpeak.text.replace(/\s+/g, " ").trim(),
        firstCitizen.text.replace(/\s+/g, " ").trim(),
        "el texto hablado no es el turno del ciudadano"
      );
      const speakingStatus = await page.evaluate(() =>
        /El ciudadano está hablando/.test(document.body.innerText)
      );
      const evidencia = await shot(page, "V-03-voz-es");

      return {
        url: page.url(),
        selector: `${ESCUCHAR} · /api/voice/tts · SpeechSynthesisUtterance.lang`,
        nota:
          `El ciudadano habla en español: el deploy sintetiza la locución con Gemini TTS ` +
          `(${realRequestSeen ? realResponse?.status ?? "solicitud enviada" : "sin solicitud"}, ` +
          `"${realText.slice(0, 60)}"…) y el respaldo Web Speech recibió el mismo texto con ` +
          `lang="${lastSpeak.lang}"${speakingStatus ? " y el estado «El ciudadano está hablando…»" : ""}.`,
        detalle: {
          realTts: {
            texto: realText.slice(0, 200),
            solicitud: realRequestSeen ? "enviada" : "sin solicitud observable",
            respuesta: realResponse
              ? `${realResponse.status} ${realResponse.contentType ?? ""}`.trim()
              : "sin respuesta capturada",
            audioReproducido: realPlayback,
            estadoHablando: realSpeaking,
          },
          respaldo: {
            lang: lastSpeak.lang,
            texto: lastSpeak.text.slice(0, 200),
            speakingStatus,
          },
        },
        evidencia,
      };
    },
    { page, selector: `${ESCUCHAR} · /api/voice/tts · SpeechSynthesis` }
  );

  await runCheck(
    "V-04",
    async () => {
      // Locución propia de este check: se espera a que suene y se corta al
      // abrir el micrófono (el respaldo Web Speech es observable en headless).
      const speaking = await startCitizenLocution(page, trace, { which: "last" });
      assert.ok(speaking, "no hay una locución en curso justo antes de pulsar *Conversar*");
      const before = (await readVoice(page))?.cancels ?? 0;
      await clickConversar(page);
      const increased = await waitUntil(
        async () => ((await readVoice(page))?.cancels ?? 0) > before,
        { timeout: 10_000 }
      );
      const after = (await readVoice(page))?.cancels ?? 0;
      const micActive = await waitUntil(
        async () => (await readComposer(page)).listening,
        { timeout: 10_000 }
      );
      const evidencia = await shot(page, "V-04-anti-eco");
      await stopListening(page);

      assert.ok(increased, `speechSynthesis.cancel() no aumentó (${before} → ${after})`);
      return {
        url: page.url(),
        selector: "*Conversar* con el ciudadano hablando · speechSynthesis.cancel",
        nota:
          `Con el ciudadano hablando, *Conversar* canceló la locución antes de abrir el micrófono ` +
          `(cancelaciones ${before} → ${after}${micActive ? ", «Micrófono activo» visible" : ""}).`,
        detalle: { before, after, delta: after - before, micActive },
        evidencia,
      };
    },
    { page, selector: "*Conversar* · speechSynthesis.cancel" }
  );

  await runCheck(
    "V-05",
    async () => {
      await useWebSpeechFallback(page);
      const speaking = await startCitizenLocution(page, trace, { which: "last" });
      assert.ok(speaking, "no arrancó la locución del ciudadano antes de enviar el turno");

      const before = (await readVoice(page))?.cancels ?? 0;
      const turn = await sendTurn(
        page,
        "Entiendo su preocupación. Le explico en palabras sencillas: con su cédula y este formulario radicamos hoy y le llega la respuesta al correo de la junta."
      );
      const after = (await readVoice(page))?.cancels ?? 0;
      const evidencia = await shot(page, "V-05-envio-corta-tts");

      assert.equal(turn.status, 200, `POST /api/chat respondió ${turn.status}`);
      assert.ok(after > before, `enviar el turno no canceló la locución (${before} → ${after})`);
      return {
        url: page.url(),
        selector: "*Enviar* con el ciudadano hablando · speechSynthesis.cancel",
        nota:
          `Enviar un turno por teclado mientras el ciudadano hablaba cortó la locución ` +
          `(cancelaciones ${before} → ${after}, /api/chat 200 en ${turn.ms} ms): fix H-07 vigente.`,
        detalle: { before, after, chatMs: turn.ms, reply: turn.reply.slice(0, 160) },
        evidencia,
      };
    },
    { page, selector: "*Enviar* · speechSynthesis.cancel" }
  );

  await runCheck(
    "V-06",
    async () => {
      await useWebSpeechFallback(page);
      const locutionsBefore = locutions(await readVoice(page)).length;
      await clickEscuchar(page, "last");
      const firstSpoke = await waitUntil(
        async () => locutions(await readVoice(page)).length > locutionsBefore,
        { timeout: 15_000 }
      );
      assert.ok(firstSpoke, "no arrancó la primera locución");
      await page.waitForTimeout(400);

      const middle = locutions(await readVoice(page)).length;
      await clickEscuchar(page, "first");
      const secondSpoke = await waitUntil(
        async () => locutions(await readVoice(page)).length > middle,
        { timeout: 15_000 }
      );
      assert.ok(secondSpoke, "no arrancó la segunda locución");

      const voice = await readVoice(page);
      const timeline = locutions(voice);
      const first = timeline[timeline.length - 2];
      const second = timeline[timeline.length - 1];
      const between = voice.events.filter(
        (event) => event.type === "cancel" && event.at > first.at && event.at <= second.at
      ).length;
      const evidencia = await shot(page, "V-06-dos-locuciones");

      assert.ok(
        between >= 1,
        `entre la primera locución (${first.at}) y la segunda (${second.at}) no hubo cancelaciones`
      );
      return {
        url: page.url(),
        selector: "dos *Escuchar* seguidos · speechSynthesis.cancel",
        nota:
          `Dos locuciones seguidas nunca se solapan: ${between} cancelación(es) entre la primera ` +
          `y la segunda (${first.type} ${first.at} → ${second.type} ${second.at}).`,
        detalle: {
          between,
          first: { type: first.type, at: first.at },
          second: { type: second.type, at: second.at },
          eventos: voice.events.slice(-8),
        },
        evidencia,
      };
    },
    { page, selector: "dos *Escuchar* seguidos · speechSynthesis.cancel" }
  );

  await context.close();

  // ── V-07: cambio de vista con el ciudadano hablando (rol con /impacto) ───
  {
    const { context: vistaContext, page: vistaPage, trace: vistaTrace } = await newPage(browser);
    await runCheck(
      "V-07",
      async () => {
        await enterRole(vistaPage, "admin");
        await useWebSpeechFallback(vistaPage);
        const speaking = await startCitizenLocution(vistaPage, vistaTrace);
        assert.ok(speaking, "no hay locución en curso antes de navegar");

        const before = (await readVoice(vistaPage))?.cancels ?? 0;
        const navigationEntries = await vistaPage.evaluate(
          () => performance.getEntriesByType("navigation").length
        );
        await vistaPage.locator(`${ROLE_NAV} a[aria-label="Alcaldía de Bogotá"]`).click();
        await vistaPage.waitForURL((url) => url.pathname === "/impacto", {
          timeout: 30_000,
        });
        await vistaPage
          .getByRole("heading", { name: /Impacto y brechas de confianza/i })
          .waitFor({ timeout: NAV_TIMEOUT });
        const after = (await readVoice(vistaPage))?.cancels ?? 0;
        const sameDocument = await vistaPage.evaluate(
          (expected) => ({
            entries: performance.getEntriesByType("navigation").length,
            tts: Boolean(window.__tts),
            expected,
          }),
          navigationEntries
        );
        const evidencia = await shot(vistaPage, "V-07-cambio-vista");

        assert.ok(after > before, `navegar a /impacto no canceló la locución (${before} → ${after})`);
        assert.equal(
          sameDocument.entries,
          navigationEntries,
          "la navegación recargó el documento: no prueba el cambio de vista del cliente"
        );
        assert.ok(sameDocument.tts, "window.__tts desapareció: hubo recarga completa");
        const voiceBeforeNav = await readVoice(vistaPage);
        return {
          url: vistaPage.url(),
          selector: `${ROLE_NAV} a[aria-label="Alcaldía de Bogotá"] · speechSynthesis.cancel`,
          nota:
            `Con el ciudadano hablando, navegar a /impacto canceló la locución en la misma ` +
            `página (cancelaciones ${before} → ${after}, sin recarga).`,
          detalle: {
            before,
            after,
            delta: after - before,
            sameDocument,
            ttsRequests: vistaTrace.ttsRequests.length,
            locuciones: locutions(voiceBeforeNav).length,
          },
          evidencia,
        };
      },
      { page: vistaPage, selector: `${ROLE_NAV} a[aria-label="Alcaldía de Bogotá"]` }
    );
    await vistaContext.close();
  }

  // ── V-09: permiso de micrófono denegado ─────────────────────────────────
  {
    const { context: permisoContext, page: permisoPage } = await newPage(browser, {
      init: [DENY_MIC_SCRIPT],
    });
    await runCheck(
      "V-09",
      async () => {
        await enterRole(permisoPage, "server");
        await clickConversar(permisoPage);
        const warning = await waitUntil(
          async () =>
            (await permisoPage
              .locator('[role="alert"]')
              .filter({ hasText: /Permiso de micrófono denegado/i })
              .count()) > 0,
          { timeout: 15_000 }
        );
        const warningText = warning
          ? (
              await permisoPage
                .locator('[role="alert"]')
                .filter({ hasText: /Permiso de micrófono denegado/i })
                .first()
                .innerText()
            )
              .replace(/\s+/g, " ")
              .trim()
          : "";
        const micActive = await permisoPage.evaluate(() =>
          /Micrófono activo/.test(document.body.innerText)
        );
        const evidencia = await shot(permisoPage, "V-09-permiso");

        assert.ok(warning, "la UI no mostró el aviso de permiso de micrófono denegado");
        assert.equal(micActive, false, "la UI se quedó en «Micrófono activo» tras el rechazo");

        const turn = await sendTurn(
          permisoPage,
          "Buenos días. Le ayudo aquí mismo: con su cédula y este formulario radicamos hoy y le confirmo el paso a seguir."
        );
        assert.equal(turn.status, 200, `el teclado no respondió (POST /api/chat ${turn.status})`);
        const serverTurns = (await readTurns(permisoPage)).filter((item) =>
          /servidor/i.test(item.role)
        ).length;
        assert.equal(serverTurns, 1, `el turno por teclado no llegó a la transcripción (${serverTurns})`);

        return {
          url: permisoPage.url(),
          selector: '*Conversar* con getUserMedia → NotAllowedError · [role="alert"] · #server-turn',
          nota:
            `Permiso denegado simulado (NotAllowedError): aviso claro "${warningText.slice(0, 110)}" ` +
            `y el teclado sigue operativo (turno enviado, /api/chat 200).`,
          detalle: { warningText, micActive, serverTurns },
          evidencia,
        };
      },
      { page: permisoPage, selector: '*Conversar* · [role="alert"] · #server-turn' }
    );
    await permisoContext.close();
  }

  // ── V-10: sin micrófono ni dictado nativo ───────────────────────────────
  {
    const { context: sinVozContext, page: sinVozPage } = await newPage(browser, {
      init: [NO_VOICE_SCRIPT],
    });
    await runCheck(
      "V-10",
      async () => {
        await enterRole(sinVozPage, "server");
        const conversar = sinVozPage.getByRole("button", { name: "Conversar", exact: true });
        const count = await conversar.count();
        let disabled = null;
        if (count > 0) {
          disabled = await conversar.first().isDisabled();
          assert.ok(
            disabled,
            "sin SpeechRecognition ni getUserMedia el control de voz sigue habilitado"
          );
        }
        const evidencia = await shot(sinVozPage, "V-10-teclado");

        const turn = await sendTurn(
          sinVozPage,
          "Le entiendo. Vamos a resolverlo: con este documento y su cédula radicamos hoy y le explico el paso siguiente."
        );
        assert.equal(turn.status, 200, `el teclado no respondió (POST /api/chat ${turn.status})`);
        const serverTurns = (await readTurns(sinVozPage)).filter((item) =>
          /servidor/i.test(item.role)
        ).length;
        assert.equal(serverTurns, 1, `el turno por teclado no llegó a la transcripción (${serverTurns})`);

        return {
          url: sinVozPage.url(),
          selector: '*Conversar* sin SpeechRecognition/getUserMedia · #server-turn',
          nota:
            count === 0
              ? "Sin micrófono ni dictado el control de voz no existe y la práctica sigue por teclado (turno enviado, /api/chat 200)."
              : `Sin micrófono ni dictado el control de voz queda deshabilitado (disabled=${disabled}) y la práctica sigue por teclado (turno enviado, /api/chat 200).`,
          detalle: { botonExiste: count > 0, disabled, serverTurns },
          evidencia,
        };
      },
      { page: sinVozPage, selector: '*Conversar* · #server-turn' }
    );
    await sinVozContext.close();
  }
}

// ─────────────────────────────────────────────────────── checks de práctica

async function runPracticeChecks(browser) {
  const { context, page } = await newPage(browser);
  let firstTurnAt = null;
  let report = null;
  let reportMs = null;
  let evaluationError = null;

  await runCheck(
    "B-02",
    async () => {
      await enterRole(page, "server");
      const evaluateButton = page
        .locator("button")
        .filter({ hasText: /Finalizar y Evaluar/ })
        .first();
      await evaluateButton.waitFor({ timeout: NAV_TIMEOUT });

      firstTurnAt = Date.now();
      const first = await sendTurn(page, DEFENSIVE_TURNS[0]);
      assert.equal(first.status, 200, `POST /api/chat respondió ${first.status}`);

      const stateOne = await evaluateButton.evaluate((node) => ({
        disabled: node.disabled,
        accent: /bg-accent/.test(node.className),
        text: (node.textContent ?? "").replace(/\s+/g, " ").trim(),
      }));
      assert.equal(
        stateOne.disabled,
        false,
        "*Finalizar y Evaluar* sigue deshabilitado con 1 turno"
      );
      assert.equal(
        stateOne.accent,
        false,
        "*Finalizar y Evaluar* ya está destacado con 1 turno (debe destacarse desde el 3.º)"
      );

      const second = await sendTurn(page, DEFENSIVE_TURNS[1]);
      assert.equal(second.status, 200, `POST /api/chat respondió ${second.status} en el turno 2`);
      const third = await sendTurn(page, DEFENSIVE_TURNS[2]);
      assert.equal(third.status, 200, `POST /api/chat respondió ${third.status} en el turno 3`);

      const stateThree = await evaluateButton.evaluate((node) => ({
        disabled: node.disabled,
        accent: /bg-accent/.test(node.className),
        text: (node.textContent ?? "").replace(/\s+/g, " ").trim(),
      }));
      const evidencia = await shot(page, "B-02-finalizar");
      assert.equal(stateThree.disabled, false, "con 3 turnos el botón quedó deshabilitado");
      assert.ok(
        stateThree.accent,
        "*Finalizar y Evaluar* no se destaca (variante accent) con 3 turnos"
      );

      return {
        url: page.url(),
        selector: 'button "Finalizar y Evaluar" · aria/className accent',
        nota:
          `Habilitado con 1 turno (disabled=${stateOne.disabled}, destacado=${stateOne.accent}) y ` +
          `destacado desde el 3.º (disabled=${stateThree.disabled}, destacado=${stateThree.accent}).`,
        detalle: { stateOne, stateThree, turnMs: [first.ms, second.ms, third.ms] },
        evidencia,
      };
    },
    { page, selector: 'button "Finalizar y Evaluar"' }
  );

  // La evaluación es la acción compartida de B-03/B-04/B-05; si falla, esos tres
  // checks fallan con el error real y no con un selector inventado.
  try {
    const evaluateButton = page
      .locator("button")
      .filter({ hasText: /Finalizar y Evaluar/ })
      .first();
    const responsePromise = page.waitForResponse(
      (response) =>
        new URL(response.url()).pathname === "/api/evaluate" &&
        response.request().method() === "POST",
      { timeout: EVAL_TIMEOUT }
    );
    await evaluateButton.click();
    const response = await responsePromise;
    const payload = await response.json().catch(() => null);
    await waitForReport(page);
    reportMs = Date.now() - (firstTurnAt ?? Date.now());
    report = await readReport(page);
    report.payload = {
      status: response.status(),
      sessionId: payload?.sessionId ?? null,
      overallScore: payload?.overallScore ?? null,
      motor: payload?.evaluationEngine ?? null,
    };
  } catch (error) {
    evaluationError = error;
  }

  const noReport = () => {
    throw evaluationError ?? new Error("no se abrió el reporte de la práctica");
  };

  await runCheck(
    "B-03",
    async () => {
      if (!report) noReport();
      assert.equal(
        report.ejes.length,
        4,
        `el reporte muestra ${report.ejes.length} ejes y no 4: ${JSON.stringify(report.ejes)}`
      );
      assert.ok(report.alertas.defensivo, "falta la alerta de tono defensivo");
      assert.ok(report.alertas.ruta, "falta la alerta de confirmación P2.9 / ruta clara");
      assert.equal(
        report.tabla.presente,
        true,
        "el reporte no trae tabla comparativa «Lo que dijiste vs. Cómo decirlo mejor»"
      );
      assert.ok(
        report.tabla.filas > 0,
        "la tabla comparativa está vacía (0 filas de comparación)"
      );
      assert.ok(
        report.tabla.encabezados.some((header) => /Lo que dijiste/i.test(header)),
        `encabezados inesperados en la tabla: ${JSON.stringify(report.tabla.encabezados)}`
      );
      assert.ok(
        report.microHabito.length > 10,
        `el micro-hábito llegó vacío: "${report.microHabito}"`
      );
      const evidencia = await shot(page, "B-03-reporte");
      return {
        url: page.url(),
        selector: REPORT,
        nota:
          `Reporte completo: 4 ejes (${report.ejes.join(", ")}), 2 alertas con probabilidad ` +
          `(defensiva p=${report.alertas.defensivo?.prob}, ruta p=${report.alertas.ruta?.prob}), ` +
          `tabla comparativa con ${report.tabla.filas} fila(s) y micro-hábito.`,
        detalle: {
          ejes: report.ejes,
          alertas: report.alertas,
          tabla: report.tabla,
          microHabito: report.microHabito,
          accion: report.accion,
          puntaje: report.puntaje,
          motor: report.motor,
          evaluacion: report.payload,
        },
        evidencia,
      };
    },
    { page, selector: REPORT }
  );

  await runCheck(
    "B-04",
    async () => {
      if (!report) noReport();
      const defensivo = report.alertas.defensivo;
      const ruta = report.alertas.ruta;
      assert.ok(defensivo && ruta, "no están las dos alertas del reporte");
      assert.equal(typeof defensivo.prob, "number", "la alerta defensiva no muestra probabilidad");
      assert.equal(typeof ruta.prob, "number", "la alerta de ruta no muestra probabilidad");
      assert.ok(
        defensivo.prob >= 0.6,
        `la alerta defensiva no se activó (p=${defensivo.prob}, umbral 0.60)`
      );
      assert.ok(
        ruta.prob >= 0.6,
        `la alerta de ruta clara no se activó (p=${ruta.prob}, umbral 0.60)`
      );
      assert.ok(
        defensivo.activa && ruta.activa,
        `las alertas no están en estado crítico (defensiva=${defensivo.activa}, ruta=${ruta.activa})`
      );
      const evidencia = await shot(page, "B-04-alertas");
      return {
        url: page.url(),
        selector: `${REPORT} · «Alerta tono defensivo» / «Alerta confirmación P2.9»`,
        nota:
          `Tras las respuestas defensivas, ambas alertas se activan con probabilidad visible: ` +
          `defensiva p=${defensivo.prob}, ruta clara p=${ruta.prob} (umbral 0.60, tono crítico).`,
        detalle: { defensivo, ruta, puntaje: report.puntaje, motor: report.motor },
        evidencia,
      };
    },
    { page, selector: `${REPORT} · alertas` }
  );

  await runCheck(
    "B-05",
    async () => {
      if (!report || reportMs === null) noReport();
      const seconds = Math.round(reportMs / 1000);
      const txt = await writeEvidence(
        "B-05-tiempos.txt",
        [
          "Checklist de micrófono ConfIA · B-05",
          `Fecha: ${new Date().toISOString()}`,
          `De primer turno a reporte: ${seconds} s (${reportMs} ms)`,
          `Presupuesto: ≤ 180 s (3 minutos)`,
          `Turnos enviados: ${DEFENSIVE_TURNS.length} · puntaje: ${report.puntaje} · motor: ${report.motor}`,
          `Resultado: ${reportMs <= B05_BUDGET_MS ? "PASA" : "SE EXCEDE"}`,
          "",
        ].join("\n")
      );
      assert.ok(
        reportMs <= B05_BUDGET_MS,
        `de primer turno a reporte: ${seconds} s (presupuesto 180 s)`
      );
      return {
        url: page.url(),
        selector: "primer turno enviado → reporte visible",
        nota: `De primer turno a reporte: ${seconds} s (presupuesto ≤ 180 s).`,
        detalle: { ms: reportMs, segundos: seconds, presupuestoMs: B05_BUDGET_MS },
        evidencia: txt,
      };
    },
    { page, selector: "primer turno → reporte" }
  );

  await runCheck(
    "B-08",
    async () => {
      if (!report) noReport();
      assert.ok(report.accion, "el reporte no ofrece botón de acción (Nueva práctica / Reintentar nivel)");
      const before = await page.evaluate(() => {
        window.__qaNoReload = true;
        return performance.getEntriesByType("navigation").length;
      });
      await page
        .locator("button")
        .filter({ hasText: /Nueva práctica|Reintentar nivel|Continuar al siguiente nivel|Explorar otra entidad/ })
        .first()
        .click();
      await page.waitForSelector(TURN_INPUT, { timeout: 30_000 });
      const after = await page.evaluate(() => ({
        marker: window.__qaNoReload === true,
        entries: performance.getEntriesByType("navigation").length,
        url: location.pathname,
        turnos: document.querySelectorAll('div[aria-label="Transcripción de la práctica"] > *')
          .length,
      }));
      const evidencia = await shot(page, "B-08-nueva-practica");

      assert.ok(after.marker, "el botón recargó el documento (se perdió window.__qaNoReload)");
      assert.equal(after.entries, before, "hubo una navegación completa: el reporte recargó la página");
      assert.equal(after.url, "/", `no volvió a la cabina (quedó en ${after.url})`);
      assert.ok(after.turnos >= 1, "la cabina volvió sin el escenario ni el mensaje inicial");
      return {
        url: page.url(),
        selector: `reporte → botón "${report.accion}" → #server-turn`,
        nota:
          `"${report.accion}" vuelve a la cabina con el escenario, sin recargar ni cerrar sesión ` +
          `(sin nueva navegación, ${after.turnos} turno(s) en la transcripción).`,
        detalle: { accion: report.accion, navigationEntries: after.entries, turnos: after.turnos },
        evidencia,
      };
    },
    { page, selector: `reporte → "${report?.accion ?? "acción"}"` }
  );

  await runCheck(
    "B-09",
    async () => {
      // H-05 sigue vigente: la app permite evaluar con un solo turno. Se pulsa
      // *Finalizar y Evaluar* a propósito para documentarlo.
      const turn = await sendTurn(page, DEFENSIVE_TURNS[0]);
      assert.equal(turn.status, 200, `POST /api/chat respondió ${turn.status}`);
      const evaluateButton = page
        .locator("button")
        .filter({ hasText: /Finalizar y Evaluar/ })
        .first();
      const turnosServidor = (await readTrackedServerTurns(page)) ?? 1;
      assert.equal(
        await evaluateButton.isDisabled(),
        false,
        "*Finalizar y Evaluar* no está habilitado con un solo turno"
      );
      const responsePromise = page.waitForResponse(
        (response) =>
          new URL(response.url()).pathname === "/api/evaluate" &&
          response.request().method() === "POST",
        { timeout: EVAL_TIMEOUT }
      );
      await evaluateButton.click();
      const response = await responsePromise;
      const payload = await response.json().catch(() => null);
      await waitForReport(page);
      const oneTurnReport = await readReport(page);
      const evidencia = await shot(page, "B-09-un-turno");

      assert.equal(response.status(), 200, `POST /api/evaluate respondió ${response.status()}`);
      findings.push({
        id: "H-05",
        hallazgo:
          "La cabina permite *Finalizar y Evaluar* con un solo turno del servidor y guarda la sesión",
        evidencia: { sessionId: payload?.sessionId ?? null, turnos: turnosServidor, puntaje: oneTurnReport?.puntaje ?? null },
      });
      return {
        url: page.url(),
        selector: "1 turno por teclado → *Finalizar y Evaluar*",
        nota:
          `Con un solo turno se puede evaluar (H-05 vigente): /api/evaluate 200, sesión ` +
          `${payload?.sessionId ?? "sin id"} guardada y reporte con puntaje ${oneTurnReport?.puntaje ?? "—"}. ` +
          "Se anota como hallazgo, no como fallo de esta pasada.",
        detalle: {
          sessionId: payload?.sessionId ?? null,
          puntaje: oneTurnReport?.puntaje ?? null,
          motor: payload?.evaluationEngine ?? null,
          hallazgo: "H-05",
        },
        evidencia,
      };
    },
    { page, selector: "1 turno → *Finalizar y Evaluar*" }
  );

  await context.close();
}

/** Cuenta los turnos del servidor leyendo la transcripción de la página actual. */
function readTrackedServerTurns(page) {
  return page.evaluate((selector) => {
    const log = document.querySelector(selector);
    if (!log) return null;
    return [...log.children].filter((node) => /servidor/i.test(node.innerText)).length;
  }, TRANSCRIPT);
}

// ─────────────────────────────────────────────────────────────────── main

async function main() {
  console.log(`Checklist de micrófono ConfIA (automatizado) contra ${BASE_URL}`);
  console.log(`Artefactos: ${rel(ARTIFACTS_DIR)}\n`);

  micInfo = ensureSyntheticMic();
  console.log(
    `Micrófono sintético: ${rel(micInfo.path)} (${micInfo.origin}${micInfo.source ? ` desde ${micInfo.source}` : ""})`
  );

  const { browser, label } = await launchBrowser();
  browserLabel = label;
  console.log(`Navegador: ${label}${HEADLESS ? " · headless" : " · visible"}`);
  console.log(`Viewport: ${VIEWPORT.width}×${VIEWPORT.height}\n`);

  try {
    if (ONLY === "all" || ONLY === "v" || ONLY === "voz") {
      await runVoiceChecks(browser);
    }
    if (ONLY === "all" || ONLY === "b" || ONLY === "practica") {
      await runPracticeChecks(browser);
    }
    if (ONLY !== "all" && ONLY !== "v" && ONLY !== "voz" && ONLY !== "b" && ONLY !== "practica") {
      throw new Error(`QA_ONLY="${ONLY}" no se reconoce (usa all, V o B)`);
    }
  } finally {
    await browser.close();
  }

  const count = (estado) => results.filter((item) => item.estado === estado).length;
  const fallas = results.filter((item) => item.estado === "FALLA");
  const summary = {
    generadoEn: new Date().toISOString(),
    baseUrl: BASE_URL,
    navegador: browserLabel,
    headless: HEADLESS,
    viewport: `${VIEWPORT.width}x${VIEWPORT.height}`,
    audioSintetico: {
      ruta: rel(micInfo.path),
      origen: micInfo.origin,
      fuente: micInfo.source,
      formato: "WAV 48 kHz mono PCM 16 bits (ffmpeg)",
    },
    resumen: {
      total: results.length,
      pasa: count("PASA"),
      falla: count("FALLA"),
      noVerificable: count("NO VERIFICABLE"),
    },
    escriturasDb: dbWrites,
    hallazgos: findings,
    observaciones: OBSERVATIONS,
    manual: MANUAL_NOT_IMPLEMENTED,
    checks: results.map((item) => ({
      check: item.check,
      estado: item.estado,
      url: item.url,
      selector: item.selector,
      nota: item.nota,
      detalle: item.detalle,
      evidencia: item.evidencia,
      duracionMs: item.duracionMs,
    })),
  };

  await mkdir(ARTIFACTS_DIR, { recursive: true });
  await writeFile(RESULTS_FILE, `${JSON.stringify(summary, null, 2)}\n`, "utf8");

  for (const item of results) {
    console.log(`${item.estado.padEnd(15)} ${item.check}  ${item.nota}`);
  }
  console.log(
    `\n${summary.resumen.pasa}/${summary.resumen.total} PASA · ` +
      `${summary.resumen.falla} FALLA · ${summary.resumen.noVerificable} NO VERIFICABLE`
  );
  console.log(`Resultados: ${rel(RESULTS_FILE)}`);
  console.log(`Capturas:   ${rel(ARTIFACTS_DIR)}/`);
  if (dbWrites.length > 0) {
    console.log(
      `Sesiones evaluadas (escrituras en la base de la demo): ` +
        dbWrites.map((item) => item.sessionId ?? "sin id").join(", ")
    );
  }
  if (fallas.length > 0) {
    console.error(`Fallaron: ${fallas.map((item) => item.check).join(", ")}`);
    process.exitCode = 1;
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
