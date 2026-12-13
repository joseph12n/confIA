import { cookies } from "next/headers";
import { getAuthConfig } from "@/lib/auth/config";
import { SESSION_COOKIE } from "@/lib/auth/constants";
import {
  SESSION_DURATION_SECONDS,
  signSessionToken,
  verifySessionToken,
  type SessionClaims,
} from "@/lib/auth/jwt";

export { SESSION_COOKIE };

const COOKIE_BASE = {
  httpOnly: true,
  sameSite: "lax",
  path: "/",
  secure: process.env.NODE_ENV === "production",
} as const;

export async function readSessionClaims(): Promise<SessionClaims | null> {
  const config = getAuthConfig();
  if (!config) {
    return null;
  }

  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) {
    return null;
  }

  return verifySessionToken(token, config.jwtSecret);
}

export async function setSessionCookie(
  claims: SessionClaims
): Promise<boolean> {
  const config = getAuthConfig();
  if (!config) {
    return false;
  }

  const token = await signSessionToken(claims, config.jwtSecret);
  (await cookies()).set(SESSION_COOKIE, token, {
    ...COOKIE_BASE,
    maxAge: SESSION_DURATION_SECONDS,
  });
  return true;
}

export async function clearSessionCookie(): Promise<void> {
  (await cookies()).set(SESSION_COOKIE, "", {
    ...COOKIE_BASE,
    maxAge: 0,
  });
}

export function toSessionClaims(user: {
  id: string;
  role: SessionClaims["role"];
  entityId: string | null;
  mustChangePassword: boolean;
}): SessionClaims {
  return {
    userId: user.id,
    role: user.role,
    entityId: user.entityId,
    mustChangePassword: user.mustChangePassword,
  };
}
