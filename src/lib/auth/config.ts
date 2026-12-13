export const MIN_SECRET_LENGTH = 32;

export interface AuthConfig {
  jwtSecret: Uint8Array;
  pepper: string;
}

export function getAuthConfig(): AuthConfig | null {
  const secret = process.env.JWT_SECRET?.trim() ?? "";
  const pepper = process.env.AUTH_PEPPER?.trim() ?? "";

  if (secret.length < MIN_SECRET_LENGTH || pepper.length < MIN_SECRET_LENGTH) {
    return null;
  }

  return { jwtSecret: new TextEncoder().encode(secret), pepper };
}

export function isAuthConfigured(): boolean {
  return getAuthConfig() !== null;
}
