import { SignJWT, jwtVerify, type JWTPayload } from "jose";

export const SESSION_ISSUER = "confia";
export const SESSION_AUDIENCE = "confia-session";
export const SESSION_DURATION_SECONDS = 8 * 60 * 60;

export type UserRole = "server" | "entity_lead" | "admin";

export interface SessionClaims {
  userId: string;
  role: UserRole;
  entityId: string | null;
  mustChangePassword: boolean;
}

function isUserRole(value: unknown): value is UserRole {
  return value === "server" || value === "entity_lead" || value === "admin";
}

function toClaims(payload: JWTPayload): SessionClaims | null {
  const { sub, role, entityId, mustChangePassword } = payload;

  if (typeof sub !== "string" || sub.length === 0 || !isUserRole(role)) {
    return null;
  }

  if (entityId !== null && entityId !== undefined && typeof entityId !== "string") {
    return null;
  }

  if (typeof mustChangePassword !== "boolean") {
    return null;
  }

  return {
    userId: sub,
    role,
    entityId: typeof entityId === "string" ? entityId : null,
    mustChangePassword,
  };
}

export async function signSessionToken(
  claims: SessionClaims,
  secret: Uint8Array
): Promise<string> {
  return new SignJWT({
    role: claims.role,
    entityId: claims.entityId,
    mustChangePassword: claims.mustChangePassword,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(claims.userId)
    .setIssuer(SESSION_ISSUER)
    .setAudience(SESSION_AUDIENCE)
    .setIssuedAt()
    .setExpirationTime(`${SESSION_DURATION_SECONDS}s`)
    .sign(secret);
}

export async function verifySessionToken(
  token: string,
  secret: Uint8Array
): Promise<SessionClaims | null> {
  try {
    const { payload } = await jwtVerify(token, secret, {
      issuer: SESSION_ISSUER,
      audience: SESSION_AUDIENCE,
      algorithms: ["HS256"],
    });
    return toClaims(payload);
  } catch {
    return null;
  }
}
