/**
 * Identificador anónimo de participante (issue #34).
 *
 * La cookie `confia_pid` guarda un UUID aleatorio, opaco y sin firma. No necesita
 * secreto porque no otorga privilegios: solo agrupa las prácticas del mismo navegador
 * para medir hábito. Si alguien la borra o la cambia, en el peor caso cuenta como un
 * participante nuevo.
 *
 * Privacidad (Ley 1581 de 2012): solo se acepta un UUID. Cualquier otro valor (una
 * cédula escrita a mano en la cookie, o `seed:c01`) se descarta y se genera uno nuevo,
 * así nunca llega a la base ni ensucia el KPI de participantes.
 *
 * Vive fuera de `route.ts` porque un archivo de ruta de Next.js no puede exportar
 * funciones arbitrarias, y así se puede probar.
 */

export const PARTICIPANT_COOKIE = "confia_pid";
export const PARTICIPANT_COOKIE_MAX_AGE_SECONDS = 60 * 60 * 24 * 365; // ~1 año

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Lee la cookie de participante desde la cabecera `Cookie` cruda.
 * Devuelve el UUID en minúsculas, o `null` si no hay cookie o no es un UUID.
 */
export function readParticipantKey(cookieHeader: string | null): string | null {
  if (!cookieHeader) return null;
  for (const part of cookieHeader.split(";")) {
    const eq = part.indexOf("=");
    if (eq === -1) continue;
    if (part.slice(0, eq).trim() !== PARTICIPANT_COOKIE) continue;
    const value = part.slice(eq + 1).trim();
    // En minúsculas: el mismo UUID en mayúsculas no debe contar como otra persona.
    return UUID_RE.test(value) ? value.toLowerCase() : null;
  }
  return null;
}

/**
 * Devuelve el participante de la petición, o uno nuevo si no hay cookie válida.
 * `isNew` indica que hay que enviar la cookie en la respuesta.
 */
export function resolveParticipant(req: Request): { key: string; isNew: boolean } {
  const existing = readParticipantKey(req.headers.get("cookie"));
  if (existing) return { key: existing, isNew: false };
  return { key: crypto.randomUUID(), isNew: true };
}

/** Opciones de la cookie, en el formato de `NextResponse.cookies.set`. */
export function participantCookieOptions() {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: PARTICIPANT_COOKIE_MAX_AGE_SECONDS,
  };
}
