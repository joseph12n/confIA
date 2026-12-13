#!/usr/bin/env node

const BASE_URL = (process.env.BASE_URL || "http://localhost:3000").replace(/\/$/, "");

/** Cookies de sesión ganadas con el login opcional (ver main). */
const cookieJar = new Map();

function assert(condition, message) {
  if (!condition) {
    throw new Error(`ASSERTION FAILED: ${message}`);
  }
}

async function requestJson(path, options = {}) {
  const url = `${BASE_URL}${path}`;
  const cookies = [...cookieJar].map(([name, value]) => `${name}=${value}`).join("; ");
  const res = await fetch(url, {
    headers: {
      "Content-Type": "application/json",
      ...(cookies ? { Cookie: cookies } : {}),
      ...(options.headers || {}),
    },
    ...options,
  });
  for (const raw of res.headers.getSetCookie?.() ?? []) {
    const [pair] = raw.split(";");
    const separator = pair.indexOf("=");
    if (separator > 0) {
      cookieJar.set(pair.slice(0, separator), pair.slice(separator + 1));
    }
  }
  const text = await res.text();
  let json;
  try {
    json = JSON.parse(text);
  } catch {
    throw new Error(`${path} devolvió respuesta no JSON (HTTP ${res.status}): ${text.slice(0, 200)}`);
  }
  return { status: res.status, headers: res.headers, json };
}

/**
 * ¿Está encendido el login? Un 503 en el probe significa que faltan
 * JWT_SECRET/AUTH_PEPPER y que las rutas de escritura siguen abiertas como
 * antes de #52 (modo demo anónimo). Con credenciales, inicia sesión.
 */
async function bootstrapAuth() {
  const probe = await requestJson("/api/auth/login", {
    method: "POST",
    body: JSON.stringify({
      document: "000000",
      password: ["probe", Date.now()].join("-"),
    }),
  });

  if (probe.status === 503) {
    return { canWriteFactory: true, canReadDashboard: true, smokeUser: null };
  }

  const credentials = {
    document: process.env.SMOKE_DOCUMENT || "99887766",
    password: process.env.SMOKE_PASSWORD,
  };

  if (!credentials.password) {
    console.log(
      "  [INFO] login activo sin SMOKE_PASSWORD: se verificará el 401/403 de las rutas de escritura."
    );
    return { canWriteFactory: false, canReadDashboard: false, smokeUser: null };
  }

  const loginRes = await requestJson("/api/auth/login", {
    method: "POST",
    body: JSON.stringify(credentials),
  });
  assert(loginRes.status === 200, `POST /api/auth/login -> HTTP ${loginRes.status}`);
  console.log("  [OK] POST /api/auth/login");
  return {
    canWriteFactory: true,
    canReadDashboard: loginRes.json?.role === "admin",
    smokeUser: loginRes.json,
  };
}

async function main() {
  console.log(`Ejecutando smoke tests contra ${BASE_URL}...`);

  const { canWriteFactory, canReadDashboard, smokeUser } = await bootstrapAuth();

  // 1. GET /api/entities
  const entitiesRes = await requestJson("/api/entities");
  assert(entitiesRes.status === 200, `GET /api/entities -> HTTP ${entitiesRes.status}`);
  assert(
    Array.isArray(entitiesRes.json.entities) && entitiesRes.json.entities.length >= 3,
    "Se esperan al menos 3 entidades priorizadas"
  );
  assert(
    Array.isArray(entitiesRes.json.scenarios) && entitiesRes.json.scenarios.length >= 6,
    "Se esperan al menos 6 escenarios semilla"
  );
  const firstEntity = entitiesRes.json.entities[0];
  const firstScenario = entitiesRes.json.scenarios.find(
    (s) => s.entityId === firstEntity.id
  );
  assert(Boolean(firstScenario), "Debe existir un escenario asociado a la primera entidad");
  // Un líder de entidad solo puede escribir en la suya (scope por rol).
  const writeEntity = smokeUser?.entityId
    ? entitiesRes.json.entities.find((entity) => entity.id === smokeUser.entityId) ??
      firstEntity
    : firstEntity;
  console.log("  [OK] GET /api/entities");

  // 2. POST /api/chat
  const chatRes = await requestJson("/api/chat", {
    method: "POST",
    body: JSON.stringify({
      entityId: firstEntity.id,
      scenarioId: firstScenario.id,
      transcript: [
        { role: "citizen", text: firstScenario.initialMessage },
        {
          role: "server",
          text: "Buenos días, con mucho gusto le ayudo aquí mismo para aclararle paso a paso qué soporte necesita.",
          nonVerbalAction: "open_posture_eye_contact",
        },
      ],
    }),
  });
  assert(chatRes.status === 200, `POST /api/chat -> HTTP ${chatRes.status}`);
  assert(typeof chatRes.json.reply === "string" && chatRes.json.reply.length > 0, "reply inválido");
  assert(["low", "medium", "high"].includes(chatRes.json.emotionLevel), "emotionLevel inválido");
  assert(typeof chatRes.json.shouldWrapUp === "boolean", "shouldWrapUp inválido");
  console.log("  [OK] POST /api/chat");

  // 3. POST /api/evaluate
  const evalPayload = {
    entityId: firstEntity.id,
    scenarioId: firstScenario.id,
    serverName: "Camila Rojas — Red CADE",
    transcript: [
      { role: "citizen", text: firstScenario.initialMessage },
      {
        role: "server",
        text: "Buenos días, entiendo su molestia. Con gusto reviso su carpeta y le explico paso a paso sin tecnicismos.",
        nonVerbalAction: "calm_tone_offer_seat",
        emotionalPauseUsed: true,
      },
      { role: "citizen", text: "¿Y entonces qué documento debo traer?" },
      {
        role: "server",
        text: "Solo la copia legible de su cédula en ventanilla 3 hoy mismo. ¿Le quedó claro el paso?",
      },
    ],
  };
  const evalRes = await requestJson("/api/evaluate", {
    method: "POST",
    body: JSON.stringify(evalPayload),
  });
  assert(evalRes.status === 200, `POST /api/evaluate -> HTTP ${evalRes.status}`);
  for (const key of ["empathy", "clarity", "deescalation", "resolution"]) {
    const val = evalRes.json.scores?.[key];
    assert(typeof val === "number" && val >= 1 && val <= 10, `score ${key} fuera de rango 1..10`);
  }
  assert(
    typeof evalRes.json.flags?.defensiveToneProb === "number" &&
      evalRes.json.flags.defensiveToneProb >= 0 &&
      evalRes.json.flags.defensiveToneProb <= 1,
    "flag defensiveToneProb inválida"
  );
  assert(
    Array.isArray(evalRes.json.feedback?.comparisons),
    "feedback.comparisons debe ser un arreglo"
  );
  const evaluateCookie = evalRes.headers.get("set-cookie") ?? "";
  assert(
    evaluateCookie.includes("confia_pid="),
    "POST /api/evaluate debe setear la cookie anónima confia_pid (#34)"
  );
  assert(
    /HttpOnly/i.test(evaluateCookie),
    "La cookie confia_pid debe ser HttpOnly"
  );
  console.log("  [OK] POST /api/evaluate setea confia_pid (HttpOnly)");

  // 3b. PII guard: correos y documentos, incluso separados por puntos o espacios
  const piiAliases = [
    "Camila Rojas camila@example.com",
    "Camila Rojas 1023456789",
    "Camila Rojas 1.020.304.050",
    "Camila Rojas 1 020 304 050",
  ];
  for (const alias of piiAliases) {
    const res = await requestJson("/api/evaluate", {
      method: "POST",
      body: JSON.stringify({ ...evalPayload, serverName: alias }),
    });
    assert(
      res.status === 400,
      `POST /api/evaluate con "${alias}" debe responder 400 (recibió ${res.status})`
    );
  }
  console.log("  [OK] POST /api/evaluate rechaza PII en serverName");

  // 4. POST /api/scenarios/generate
  const genRes = await requestJson("/api/scenarios/generate", {
    method: "POST",
    body: JSON.stringify({
      entityId: writeEntity.id,
      sourceType: "text",
      rawText:
        "Protocolo de atención preferencial para personas mayores y verificación de requisitos en ventanilla única del SuperCADE según Manual v3.",
    }),
  });
  if (canWriteFactory) {
    assert(genRes.status === 200, `POST /api/scenarios/generate -> HTTP ${genRes.status}`);
    assert(
      Array.isArray(genRes.json.protocolPoints) && genRes.json.protocolPoints.length === 3,
      "Se esperan exactamente 3 protocolPoints en el borrador"
    );
    console.log("  [OK] POST /api/scenarios/generate");
  } else {
    assert(
      genRes.status === 401 || genRes.status === 403,
      `POST /api/scenarios/generate sin rol debe ser 401/403 (recibió ${genRes.status})`
    );
    console.log("  [OK] POST /api/scenarios/generate exige rol");
  }

  // 5. POST /api/scenarios
  const createRes = await requestJson("/api/scenarios", {
    method: "POST",
    body: JSON.stringify({
      entityId: writeEntity.id,
      title: genRes.json.title ?? "Escenario de humo",
      tramiteContext: genRes.json.tramiteContext ?? "Contexto de humo",
      citizenPersona: genRes.json.citizenPersona ?? "Persona ciudadana",
      initialMessage: genRes.json.initialMessage ?? "Buenos días, necesito ayuda.",
      protocolPoints: genRes.json.protocolPoints ?? ["a", "b", "c"],
      sourceUrl: null,
    }),
  });
  if (canWriteFactory) {
    assert(createRes.status === 201, `POST /api/scenarios -> HTTP ${createRes.status}`);
    assert(typeof createRes.json.scenario?.id === "string", "scenario.id faltante");
    console.log("  [OK] POST /api/scenarios");
  } else {
    assert(
      createRes.status === 401 || createRes.status === 403,
      `POST /api/scenarios sin rol debe ser 401/403 (recibió ${createRes.status})`
    );
    console.log("  [OK] POST /api/scenarios exige rol");
  }

  // 6. GET /api/dashboard
  const dashRes = await requestJson("/api/dashboard");
  if (canReadDashboard) {
    assert(dashRes.status === 200, `GET /api/dashboard -> HTTP ${dashRes.status}`);
    assert(Boolean(dashRes.json.latestPractice), "latestPractice debe estar presente");
    assert(
      Array.isArray(dashRes.json.weeklyEvolution) && dashRes.json.weeklyEvolution.length === 4,
      "weeklyEvolution debe tener 4 semanas"
    );
    assert(
      Array.isArray(dashRes.json.entityComparison) && dashRes.json.entityComparison.length >= 3,
      "entityComparison debe incluir al menos 3 entidades"
    );
    assert(
      typeof dashRes.json.kpis.participants === "number",
      "kpis.participants debe existir (#34)"
    );
    assert(
      typeof dashRes.json.kpis.repeatRatePercent === "number",
      "kpis.repeatRatePercent debe existir (#34)"
    );
    assert(
      dashRes.json.kpis.participants >= dashRes.json.kpis.sessionsDistribution.one,
      "la distribución no puede superar el total de participantes"
    );
    console.log("  [OK] GET /api/dashboard");
  } else {
    assert(
      dashRes.status === 401 || dashRes.status === 403,
      `GET /api/dashboard sin rol admin debe ser 401/403 (recibió ${dashRes.status})`
    );
    console.log("  [OK] GET /api/dashboard exige rol admin");
  }

  console.log("Todos los smoke tests de ConfIA pasaron correctamente.");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
