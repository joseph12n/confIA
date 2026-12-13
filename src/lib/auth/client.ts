import type { SessionUser, UserProgress } from "@/lib/auth/contracts";

export type AuthRole = SessionUser["role"];

const ROLE_HOME: Record<AuthRole, string> = {
  server: "/",
  entity_lead: "/entidades",
  admin: "/impacto",
};

const ROLE_LABELS: Record<AuthRole, string> = {
  server: "Servidor Público",
  entity_lead: "Líder de Entidad",
  admin: "Alcaldía de Bogotá",
};

const NO_STORE_INIT = {
  cache: "no-store",
  credentials: "same-origin",
} as const;

const LOGIN_FALLBACK = "No fue posible iniciar sesión.";
const CHANGE_PASSWORD_FALLBACK = "No fue posible cambiar la contraseña.";
const PROGRESS_FALLBACK = "No fue posible consultar tu progreso.";

/**
 * El header vive en el layout y sobrevive a la navegación cliente, así que no se
 * vuelve a montar al iniciar sesión. Este evento le avisa que la sesión cambió.
 */
export const SESSION_CHANGED_EVENT = "confia:session-changed";

export function announceSessionChange(): void {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(SESSION_CHANGED_EVENT));
  }
}

export class AuthRequestError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = "AuthRequestError";
    this.status = status;
  }
}

export function roleHomePath(role: AuthRole): string {
  return ROLE_HOME[role];
}

export function roleLabel(role: AuthRole): string {
  return ROLE_LABELS[role];
}

export function normalizeDocument(value: string): string {
  return value.replace(/\s+/g, "");
}

export function documentValidationError(value: string): string | null {
  const document = normalizeDocument(value);
  if (document.length === 0) {
    return "Escribe tu documento de identidad.";
  }
  if (!/^\d+$/.test(document)) {
    return "El documento solo admite números, sin puntos ni letras.";
  }
  if (document.length < 6 || document.length > 10) {
    return "El documento debe tener entre 6 y 10 dígitos.";
  }
  return null;
}

export function newPasswordValidationError(
  newPassword: string,
  currentPassword: string
): string | null {
  if (newPassword.length < 8) {
    return "La contraseña nueva debe tener al menos 8 caracteres.";
  }
  if (newPassword.length > 200) {
    return "La contraseña nueva no puede superar 200 caracteres.";
  }
  if (newPassword === currentPassword) {
    return "La contraseña nueva debe ser distinta de la actual.";
  }
  return null;
}

async function readErrorMessage(
  res: Response,
  fallback: string
): Promise<string> {
  try {
    const body = (await res.json()) as { error?: string } | null;
    const message = body?.error?.trim();
    return message && message.length > 0 ? message : fallback;
  } catch {
    return fallback;
  }
}

/**
 * Devuelve el usuario de la sesión o `null` cuando no hay sesión activa o la
 * autenticación no está configurada (401 / 503), que en la UI se tratan igual:
 * modo respaldo anónimo de la issue #34.
 */
export async function fetchSession(): Promise<SessionUser | null> {
  const res = await fetch("/api/auth/me", NO_STORE_INIT);
  if (res.status === 401 || res.status === 503) {
    return null;
  }
  if (!res.ok) {
    throw new AuthRequestError(
      res.status,
      await readErrorMessage(res, "No fue posible consultar la sesión.")
    );
  }
  return (await res.json()) as SessionUser;
}

export async function loginRequest(input: {
  document: string;
  password: string;
}): Promise<SessionUser> {
  const res = await fetch("/api/auth/login", {
    ...NO_STORE_INIT,
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      document: normalizeDocument(input.document),
      password: input.password,
    }),
  });

  if (!res.ok) {
    throw new AuthRequestError(
      res.status,
      await readErrorMessage(res, LOGIN_FALLBACK)
    );
  }

  return (await res.json()) as SessionUser;
}

export async function logoutRequest(): Promise<void> {
  const res = await fetch("/api/auth/logout", {
    ...NO_STORE_INIT,
    method: "POST",
  });

  if (!res.ok) {
    throw new AuthRequestError(
      res.status,
      await readErrorMessage(res, "No fue posible cerrar la sesión.")
    );
  }
}

export async function changePasswordRequest(input: {
  currentPassword: string;
  newPassword: string;
}): Promise<void> {
  const res = await fetch("/api/auth/change-password", {
    ...NO_STORE_INIT,
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });

  if (!res.ok) {
    throw new AuthRequestError(
      res.status,
      await readErrorMessage(res, CHANGE_PASSWORD_FALLBACK)
    );
  }
}

export async function fetchProgress(): Promise<UserProgress> {
  const res = await fetch("/api/me/progress", NO_STORE_INIT);

  if (!res.ok) {
    throw new AuthRequestError(
      res.status,
      await readErrorMessage(res, PROGRESS_FALLBACK)
    );
  }

  return (await res.json()) as UserProgress;
}
