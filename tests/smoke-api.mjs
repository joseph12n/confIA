#!/usr/bin/env node

const BASE_URL = (process.env.BASE_URL || "http://localhost:3000").replace(/\/$/, "");

function assert(condition, message) {
  if (!condition) {
    throw new Error(`ASSERTION FAILED: ${message}`);
  }
}

async function requestJson(path, options = {}) {
  const url = `${BASE_URL}${path}`;
  const res = await fetch(url, {
    headers: {
      "Content-Type": "application/json",
      ...(options.headers || {}),
    },
    ...options,
  });
  const text = await res.text();
  let json;
  try {
    json = JSON.parse(text);
  } catch {
    throw new Error(`${path} devolvió respuesta no JSON (HTTP ${res.status}): ${text.slice(0, 200)}`);
  }
  return { status: res.status, headers: res.headers, json };
}

async function main() {
  console.log(`Ejecutando smoke tests contra ${BASE_URL}...`);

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
      entityId: firstEntity.id,
      sourceType: "text",
      rawText:
        "Protocolo de atención preferencial para personas mayores y verificación de requisitos en ventanilla única del SuperCADE según Manual v3.",
    }),
  });
  assert(genRes.status === 200, `POST /api/scenarios/generate -> HTTP ${genRes.status}`);
  assert(
    Array.isArray(genRes.json.protocolPoints) && genRes.json.protocolPoints.length === 3,
    "Se esperan exactamente 3 protocolPoints en el borrador"
  );
  console.log("  [OK] POST /api/scenarios/generate");

  // 5. POST /api/scenarios
  const createRes = await requestJson("/api/scenarios", {
    method: "POST",
    body: JSON.stringify({
      entityId: firstEntity.id,
      title: genRes.json.title,
      tramiteContext: genRes.json.tramiteContext,
      citizenPersona: genRes.json.citizenPersona,
      initialMessage: genRes.json.initialMessage,
      protocolPoints: genRes.json.protocolPoints,
      sourceUrl: null,
    }),
  });
  assert(createRes.status === 201, `POST /api/scenarios -> HTTP ${createRes.status}`);
  assert(typeof createRes.json.scenario?.id === "string", "scenario.id faltante");
  console.log("  [OK] POST /api/scenarios");

  // 6. GET /api/dashboard
  const dashRes = await requestJson("/api/dashboard");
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

  console.log("Todos los smoke tests de ConfIA pasaron correctamente.");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
