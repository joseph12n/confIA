import type { UserRole } from "@/lib/auth/jwt";

/**
 * Cuentas de demostración (una por rol). Los documentos son ficticios y no
 * contienen PII; la contraseña **no** vive aquí: sale de `DEMO_USER_PASSWORD`
 * y solo la usan `pnpm db:demo-users` y el endpoint de desarrollo
 * `/api/auth/demo-accounts`.
 */
export interface DemoAccount {
  readonly role: UserRole;
  readonly label: string;
  readonly document: string;
  readonly displayAlias: string;
  readonly entitySlug: string | null;
}

export const DEMO_ACCOUNTS: readonly DemoAccount[] = [
  {
    role: "server",
    label: "Servidor Público · Red CADE",
    document: "10203040",
    displayAlias: "Camila Rojas · Red CADE",
    entitySlug: "red-cade",
  },
  {
    role: "entity_lead",
    label: "Líder de Entidad · Hábitat",
    document: "99887766",
    displayAlias: "Andrés Molina · Hábitat",
    entitySlug: "secretaria-habitat",
  },
  {
    role: "admin",
    label: "Alcaldía · Impacto y brechas",
    document: "77665544",
    displayAlias: "Dirección de Servicio a la Ciudadanía",
    entitySlug: null,
  },
];
