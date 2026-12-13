const ONBOARDING_STORAGE_KEY = "confia:onboarding:v1";

/** ¿La persona ya vio la sesión introductoria en este navegador? */
export function hasSeenOnboarding(): boolean {
  if (typeof window === "undefined") return true;
  try {
    return window.localStorage.getItem(ONBOARDING_STORAGE_KEY) === "1";
  } catch {
    return true;
  }
}

/** Marca la intro como vista (también al saltarla) para no repetirla en cada visita. */
export function markOnboardingSeen(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(ONBOARDING_STORAGE_KEY, "1");
  } catch {
    // Sin almacenamiento disponible: no es bloqueante para la práctica.
  }
}
