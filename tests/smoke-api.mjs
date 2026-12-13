#!/usr/bin/env node

const BASE_URL = (process.env.BASE_URL || "http://localhost:3000").replace(/\/$/, "");

/**
 * `SMOKE_REQUIRE_AUTH=1` convierte la falta de `SMOKE_PASSWORD` en un fallo
 * explícito (salida 2) en vez de un `[SKIP]`, para poder exigir la corrida
 * completa en la certificación de #13 sin cambiar el comportamiento por defecto.
 */
const REQUIRE_AUTH = ["1", "true", "yes"].includes(
  (process.env.SMOKE_REQUIRE_AUTH ?? "").trim().toLowerCase()
);

/** Cookies de sesión ganadas con el login opcional (ver main). */
const cookieJar = new Map();

/**
 * Sesión admin independiente para las comprobaciones de /api/dashboard.
 * Con `DEMO_ACCOUNTS=1` el smoke obtiene rol `entity_lead` (publica) y rol
 * `admin` (lee el tablero) por `POST /api/auth/demo-login`, sin exponer
 * `SMOKE_PASSWORD` ni `DEMO_USER_PASSWORD`.
 */
const adminJar = new Map();

function assert(condition, message) {
  if (!condition) {
    throw new Error(`ASSERTION FAILED: ${message}`);
  }
}

async function requestJson(path, options = {}) {
  const { jar = cookieJar, ...init } = options;
  const url = `${BASE_URL}${path}`;
  const cookies = [...jar].map(([name, value]) => `${name}=${value}`).join("; ");
  const res = await fetch(url, {
    headers: {
      "Content-Type": "application/json",
      ...(cookies ? { Cookie: cookies } : {}),
      ...(init.headers || {}),
    },
    ...init,
  });
  for (const raw of res.headers.getSetCookie?.() ?? []) {
    const [pair] = raw.split(";");
    const separator = pair.indexOf("=");
    if (separator > 0) {
      jar.set(pair.slice(0, separator), pair.slice(separator + 1));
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
    return {
      canWriteFactory: true,
      canReadDashboard: true,
      smokeUser: null,
      credentialsMissing: !process.env.SMOKE_PASSWORD,
    };
  }

  const credentials = {
    document: process.env.SMOKE_DOCUMENT || "99887766",
    password: process.env.SMOKE_PASSWORD,
  };

  if (!credentials.password) {
    // Sin credencial privada: con DEMO_ACCOUNTS=1 el deploy autentica por rol
    // (POST /api/auth/demo-login) y el smoke corre completo sin secretos.
    const demoLead = await demoLogin("entity_lead", cookieJar);
    const demoAdmin = await demoLogin("admin", adminJar);
    if (demoLead) {
      console.log("  [OK] POST /api/auth/demo-login (entity_lead, sin credenciales)");
      if (demoAdmin) {
        console.log("  [OK] POST /api/auth/demo-login (admin, sin credenciales)");
      }
      return {
        canWriteFactory: true,
        canReadDashboard: Boolean(demoAdmin),
        smokeUser: demoLead,
        credentialsMissing: false,
      };
    }
    console.log(
      "  [PENDIENTE] Sin sesión: no hay SMOKE_PASSWORD ni acceso demo habilitado (DEMO_ACCOUNTS=1);"
    );
    console.log(
      "              se verifican solo los contratos HTTP y el 401/403 de las rutas de escritura,"
    );
    console.log(
      "              pero NO la frescura de /api/dashboard ni la publicación real de escenarios (#13)."
    );
    console.log(
      "              Corrida completa: habilita DEMO_ACCOUNTS=1 en el deploy o pasa SMOKE_PASSWORD."
    );
    console.log(
      "              (escribe 1 sesión y 1 escenario en la base de la demo; coordinar con el dueño)."
    );
    return {
      canWriteFactory: false,
      canReadDashboard: false,
      smokeUser: null,
      credentialsMissing: true,
    };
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
    credentialsMissing: false,
  };
}

/** Login por rol del acceso demo (DEMO_ACCOUNTS=1). Devuelve el usuario o null. */
async function demoLogin(role, jar) {
  const res = await requestJson("/api/auth/demo-login", {
    method: "POST",
    body: JSON.stringify({ role }),
    jar,
  });
  return res.status === 200 ? res.json : null;
}

async function main() {
  console.log(`Ejecutando smoke tests contra ${BASE_URL}...`);

  const { canWriteFactory, canReadDashboard, smokeUser, credentialsMissing } =
    await bootstrapAuth();

  if (REQUIRE_AUTH && credentialsMissing) {
    console.error(
      "FALLO: SMOKE_REQUIRE_AUTH=1 pero no hay sesión: falta SMOKE_PASSWORD o el acceso demo (DEMO_ACCOUNTS=1). La corrida no certifica #13."
    );
    process.exit(2);
  }

  // Las lecturas de tablero van con la sesión admin (demo-login) cuando existe;
  // si el login fue por SMOKE_PASSWORD, se usa la misma sesión primaria.
  const dashboardJar = adminJar.size > 0 ? adminJar : cookieJar;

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
  assert(
    /no-store/i.test(entitiesRes.headers.get("cache-control") ?? ""),
    "GET /api/entities debe responder Cache-Control con no-store (lecturas sin caché)"
  );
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
  // Marca de tiempo del arranque de la sesión: sirve para probar que la práctica
  // que veremos en /api/dashboard es la de ahora y no una respuesta cacheada.
  // El desfase entre el reloj de Node y el de PostgreSQL (que pone created_at)
  // puede llegar a segundos en una base hosteada (Neon/Supabase); se toleran 5 s.
  const CLOCK_SKEW_TOLERANCE_MS = 5000;
  const sessionStartedAtMs = Date.now();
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

  // 3b. Frescura de /api/dashboard: la sesión recién evaluada debe aparecer como
  //     latestPractice en la lectura inmediata (sin caché) del tablero cuando
  //     la sesión actual tiene permiso de lectura admin.
  const evalSessionId = evalRes.json.sessionId;
  assert(
    typeof evalSessionId === "string" && evalSessionId.length > 0,
    "POST /api/evaluate no devolvió sessionId"
  );
  if (!canReadDashboard) {
    console.log(
      "  [SKIP] Frescura de /api/dashboard: requiere sesión admin (401/403 verificado en paso 6)."
    );
  } else if (evalRes.json.persistedIn !== "database") {
    // El tablero siempre lee de PostgreSQL; si la evaluación se quedó en el store
    // en memoria no hay nada que correlacionar (no es un defecto de frescura).
    console.log(
      "  [SKIP] Frescura de /api/dashboard: la evaluación se guardó en el store en memoria (persistedIn=mock) y el tablero lee de PostgreSQL."
    );
  } else {
    const dashFreshRes = await requestJson("/api/dashboard", { jar: dashboardJar });
    assert(dashFreshRes.status === 200, `GET /api/dashboard -> HTTP ${dashFreshRes.status}`);
    assert(
      /no-store/i.test(dashFreshRes.headers.get("cache-control") ?? ""),
      "GET /api/dashboard debe responder Cache-Control con no-store (lecturas sin caché)"
    );
    const latestPractice = dashFreshRes.json.latestPractice;
    assert(
      Boolean(latestPractice),
      "Frescura de /api/dashboard: latestPractice debe existir tras evaluar una sesión (posible caché o lectura sin sesión)."
    );
    assert(
      latestPractice.sessionId === evalSessionId,
      `Frescura de /api/dashboard falló: latestPractice.sessionId=${latestPractice.sessionId} ` +
        `y la sesión recién evaluada es ${evalSessionId}. Suele indicar caché o tráfico ` +
        `concurrente sobre el tablero: corre el smoke sin otras prácticas en paralelo.`
    );
    assert(
      typeof latestPractice.overallScore === "number" &&
        latestPractice.overallScore >= 1 &&
        latestPractice.overallScore <= 10,
      `latestPractice.overallScore fuera de rango 1..10 (${latestPractice.overallScore})`
    );
    const practiceCreatedAtMs = Date.parse(latestPractice.createdAt);
    assert(
      Number.isFinite(practiceCreatedAtMs),
      `latestPractice.createdAt no es una fecha válida (${latestPractice.createdAt})`
    );
    assert(
      practiceCreatedAtMs >= sessionStartedAtMs - CLOCK_SKEW_TOLERANCE_MS,
      `Frescura de /api/dashboard falló (sesión vieja o cacheada): latestPractice.createdAt=` +
        `${latestPractice.createdAt} es anterior al inicio de la sesión evaluada ` +
        `(${new Date(sessionStartedAtMs).toISOString()}).`
    );
    console.log("  [OK] GET /api/dashboard refleja la práctica recién evaluada (sin caché)");
  }

  // 3c. PII guard: correos y documentos, incluso separados por puntos o espacios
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

  // 3d. GET /api/roadmap: progreso por escenario usando la cookie confia_pid
  const roadmapRes = await requestJson("/api/roadmap");
  assert(roadmapRes.status === 200, `GET /api/roadmap -> HTTP ${roadmapRes.status}`);
  assert(
    /no-store/i.test(roadmapRes.headers.get("cache-control") ?? ""),
    "GET /api/roadmap debe responder Cache-Control con no-store"
  );
  assert(roadmapRes.json.passingScore === 8, "passingScore de roadmap debe ser 8.0");
  assert(Array.isArray(roadmapRes.json.entries), "roadmap.entries debe ser un arreglo");
  if (evalRes.json.persistedIn === "database") {
    assert(
      roadmapRes.json.entries.some((entry) => entry.scenarioId === firstScenario.id),
      "GET /api/roadmap debe incluir el escenario recién evaluado para confia_pid"
    );
  }
  console.log("  [OK] GET /api/roadmap");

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
    if (createRes.json.persistedIn !== "database") {
      // createScenario cae al store en memoria si PostgreSQL falla y responde 201
      // con persistedIn="mock"; /api/entities siempre lee de PostgreSQL.
      console.log(
        "  [SKIP] Publicación en /api/entities: el escenario quedó en memoria (persistedIn=mock) y el catálogo lee de PostgreSQL."
      );
    } else {
      // Presencia por `id` (nunca por conteo): el smoke debe ser repetible entre corridas.
      const publishedScenario = createRes.json.scenario;
      const entitiesAfterCreate = await requestJson("/api/entities");
      assert(
        entitiesAfterCreate.status === 200,
        `GET /api/entities -> HTTP ${entitiesAfterCreate.status}`
      );
      const listedScenario = entitiesAfterCreate.json.scenarios.find(
        (scenario) => scenario.id === publishedScenario.id
      );
      assert(
        Boolean(listedScenario),
        `El escenario recién publicado (${publishedScenario.id}) no aparece en GET /api/entities ` +
          `(posible caché o publicación no persistida).`
      );
      assert(
        listedScenario.title === publishedScenario.title,
        `El escenario publicado se lista con otro título: "${listedScenario.title}" != "${publishedScenario.title}"`
      );
      assert(
        listedScenario.entityId === writeEntity.id,
        `El escenario publicado debe pertenecer a la entidad ${writeEntity.id} (recibió ${listedScenario.entityId})`
      );
      console.log("  [OK] GET /api/entities lista el escenario publicado");
    }
  } else {
    assert(
      createRes.status === 401 || createRes.status === 403,
      `POST /api/scenarios sin rol debe ser 401/403 (recibió ${createRes.status})`
    );
    console.log("  [OK] POST /api/scenarios exige rol");
    console.log(
      "  [SKIP] Publicación en /api/entities: sin sesión de escritura no hay escenario que verificar."
    );
  }

  // 6. GET /api/dashboard
  const dashRes = await requestJson("/api/dashboard", { jar: dashboardJar });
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

  if (credentialsMissing) {
    console.log(
      "CERTIFICACIÓN PARCIAL: los contratos HTTP pasaron; faltan los criterios con sesión real (#13) hasta habilitar DEMO_ACCOUNTS=1 o pasar SMOKE_PASSWORD."
    );
  } else {
    console.log("Todos los smoke tests de ConfIA pasaron correctamente.");
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
