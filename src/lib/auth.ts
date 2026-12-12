import {
  createHmac,
  randomBytes,
  scryptSync,
  timingSafeEqual,
} from "node:crypto";
import type {
  CompetencyScores,
  PointsAwarded,
  UserRole,
} from "@/lib/schemas";

export const SESSION_COOKIE_NAME = "confia_session";
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7; // 7 días

const DEV_FALLBACK_SECRET = "confia-local-dev-secret-2026-only";
const DEV_FALLBACK_PEPPER = "confia-local-dev-pepper-2026-only";

function getAuthSecret(): string {
  return process.env.AUTH_SECRET?.trim() || DEV_FALLBACK_SECRET;
}

function getAuthPepper(): string {
  return process.env.AUTH_PEPPER?.trim() || DEV_FALLBACK_PEPPER;
}

/**
 * Convierte el documento de identidad (6–10 dígitos) en un hash HMAC-SHA256
 * irreversible para cumplimiento estricto de Ley 1581 de 2012.
 */
export function hashDocument(documentNumber: string): string {
  const normalized = documentNumber.replace(/\D/g, "");
  return createHmac("sha256", getAuthPepper()).update(normalized).digest("hex");
}

export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString("hex");
  const derived = scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(":");
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  if (!salt || !keyHex) return false;

  try {
    const keyBuf = Buffer.from(keyHex, "hex");
    const derivedBuf = scryptSync(password, salt, 64);
    if (keyBuf.length !== derivedBuf.length) return false;
    return timingSafeEqual(keyBuf, derivedBuf);
  } catch {
    return false;
  }
}

const ENTITY_CODES: Record<string, string> = {
  "red-cade": "CADE-2026",
  "alcaldias-locales": "ALCALDIAS-2026",
  "secretaria-habitat": "HABITAT-2026",
};

/**
 * Código institucional opcional por entidad (simula verificación de pertenencia
 * a entidad distrital). Si viene vacío es registro abierto estándar; si el usuario
 * escribe un código, debe corresponder a la entidad o al rol Alcaldía.
 */
export function validateInstitutionCode(
  code: string | undefined,
  entitySlug: string,
  role: UserRole
): { valid: boolean; verified: boolean } {
  const normalized = code?.trim().toUpperCase() ?? "";
  if (!normalized) {
    return { valid: true, verified: false };
  }

  if (role === "alcaldia" && normalized === "ALCALDIA-2026") {
    return { valid: true, verified: true };
  }

  const expectedForEntity = ENTITY_CODES[entitySlug];
  if (expectedForEntity && normalized === expectedForEntity) {
    return { valid: true, verified: true };
  }

  return { valid: false, verified: false };
}

interface SessionPayload {
  uid: string;
  role: UserRole;
  exp: number;
}

export function createSessionToken(uid: string, role: UserRole): string {
  const payload: SessionPayload = {
    uid,
    role,
    exp: Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS,
  };
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString(
    "base64url"
  );
  const sig = createHmac("sha256", getAuthSecret())
    .update(encoded)
    .digest("base64url");
  return `${encoded}.${sig}`;
}

export function verifySessionToken(token: string | undefined): SessionPayload | null {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  if (!encoded || !sig) return null;

  try {
    const expectedSig = createHmac("sha256", getAuthSecret())
      .update(encoded)
      .digest("base64url");
    const sigBuf = Buffer.from(sig);
    const expectedBuf = Buffer.from(expectedSig);
    if (sigBuf.length !== expectedBuf.length) return null;
    if (!timingSafeEqual(sigBuf, expectedBuf)) return null;

    const parsed = JSON.parse(
      Buffer.from(encoded, "base64url").toString("utf8")
    ) as Partial<SessionPayload>;

    if (
      typeof parsed.uid !== "string" ||
      typeof parsed.exp !== "number" ||
      (parsed.role !== "servidor" &&
        parsed.role !== "lider_entidad" &&
        parsed.role !== "alcaldia")
    ) {
      return null;
    }

    if (parsed.exp <= Math.floor(Date.now() / 1000)) {
      return null;
    }

    return { uid: parsed.uid, role: parsed.role, exp: parsed.exp };
  } catch {
    return null;
  }
}

export function parseCookieHeader(
  cookieHeader: string | null,
  cookieName: string
): string | undefined {
  if (!cookieHeader) return undefined;
  const pairs = cookieHeader.split(";");
  for (const pair of pairs) {
    const idx = pair.indexOf("=");
    if (idx === -1) continue;
    const name = pair.slice(0, idx).trim();
    if (name === cookieName) {
      return decodeURIComponent(pair.slice(idx + 1).trim());
    }
  }
  return undefined;
}

export function getSessionFromRequest(req: Request): SessionPayload | null {
  const token = parseCookieHeader(req.headers.get("cookie"), SESSION_COOKIE_NAME);
  return verifySessionToken(token);
}

export function isHttpsRequest(req?: Request): boolean {
  if (req) {
    const proto = req.headers.get("x-forwarded-proto");
    if (proto) return proto.split(",")[0].trim() === "https";
    try {
      return new URL(req.url).protocol === "https:";
    } catch {
      return false;
    }
  }
  return process.env.VERCEL === "1";
}

export function buildSessionCookieOptions(
  maxAge = SESSION_TTL_SECONDS,
  secure = false
) {
  return {
    name: SESSION_COOKIE_NAME,
    httpOnly: true,
    sameSite: "lax" as const,
    path: "/",
    secure,
    maxAge,
  };
}

export function getRoleHomePath(role: UserRole): string {
  switch (role) {
    case "servidor":
      return "/";
    case "lider_entidad":
      return "/entidades";
    case "alcaldia":
      return "/impacto";
  }
}

export function getRoleLabel(role: UserRole): string {
  switch (role) {
    case "servidor":
      return "Servidor Público";
    case "lider_entidad":
      return "Líder de Entidad";
    case "alcaldia":
      return "Alcaldía de Bogotá";
  }
}

/**
 * Calcula los Puntos de Confianza otorgados por completar una micro-práctica.
 */
export function calculateSessionPoints(params: {
  overallScore: number;
  scores: CompetencyScores;
  hasActiveAlert: boolean;
}): Omit<PointsAwarded, "userTotalPoints" | "streakDays"> {
  const breakdown: string[] = ["+100 pts por práctica completada"];
  let earned = 100;

  if (params.overallScore >= 7.5) {
    earned += 25;
    breakdown.push("+25 pts por desempeño sólido (>= 7.5)");
  }
  if (!params.hasActiveAlert) {
    earned += 20;
    breakdown.push("+20 pts por atención sin alertas");
  }
  if (params.scores.resolution >= 7.5) {
    earned += 15;
    breakdown.push("+15 pts por confirmación P2.9 clara");
  }

  return { earned, breakdown };
}

export interface DemoAccountBlueprint {
  id: string;
  label: string;
  subtitle: string;
  document: string;
  password: string;
  displayName: string;
  role: UserRole;
  entityId: string;
  entitySlug: string;
  entityName: string;
  verifiedInstitution: boolean;
  points: number;
  sessionsCompleted: number;
  streakDays: number;
}

export const DEMO_ACCOUNTS: DemoAccountBlueprint[] = [
  {
    id: "44444444-4444-4444-8444-444444444401",
    label: "Demo Servidor Público",
    subtitle: "Red CADE · Cabina de práctica",
    document: "1010101010",
    password: "Confia2026!",
    displayName: "Camila Rojas — Red CADE",
    role: "servidor",
    entityId: "11111111-1111-4111-8111-111111111101",
    entitySlug: "red-cade",
    entityName: "Red CADE (SuperCADE)",
    verifiedInstitution: true,
    points: 340,
    sessionsCompleted: 3,
    streakDays: 3,
  },
  {
    id: "44444444-4444-4444-8444-444444444402",
    label: "Demo Líder de Entidad",
    subtitle: "Secretaría del Hábitat · Escenarios",
    document: "2020202020",
    password: "Confia2026!",
    displayName: "Sofía Herrera — Hábitat",
    role: "lider_entidad",
    entityId: "11111111-1111-4111-8111-111111111103",
    entitySlug: "secretaria-habitat",
    entityName: "Secretaría Distrital del Hábitat",
    verifiedInstitution: true,
    points: 220,
    sessionsCompleted: 2,
    streakDays: 2,
  },
  {
    id: "44444444-4444-4444-8444-444444444403",
    label: "Demo Alcaldía de Bogotá",
    subtitle: "Secretaría General · Tablero /impacto",
    document: "3030303030",
    password: "Confia2026!",
    displayName: "Equipo Secretaría General",
    role: "alcaldia",
    entityId: "11111111-1111-4111-8111-111111111101",
    entitySlug: "red-cade",
    entityName: "Red CADE (SuperCADE)",
    verifiedInstitution: true,
    points: 150,
    sessionsCompleted: 1,
    streakDays: 1,
  },
];
