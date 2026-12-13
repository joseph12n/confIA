import type { UserRole } from "@/lib/auth/jwt";

/**
 * Cuentas de demostración (una por rol). Los documentos son ficticios y no
 * contienen PII; las contraseñas se siembran con `pnpm db:demo-users` y nunca
 * se envían al navegador (el acceso rápido entra por `POST /api/auth/demo-login`
 * cuando `DEMO_ACCOUNTS=1` y `NEXT_PUBLIC_APP_ENV !== "production"`).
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

/**
 * Habilita el acceso rápido de 1 clic en demos desplegadas (`NEXT_PUBLIC_APP_ENV=demo`
 * o `development`), manteniendo apagado el endpoint en producción real.
 */
export function isDemoAccountsEnabled(): boolean {
  return (
    process.env.DEMO_ACCOUNTS === "1" &&
    process.env.NEXT_PUBLIC_APP_ENV !== "production"
  );
}

export function findDemoAccountByRole(role: UserRole): DemoAccount | undefined {
  return DEMO_ACCOUNTS.find((account) => account.role === role);
}
