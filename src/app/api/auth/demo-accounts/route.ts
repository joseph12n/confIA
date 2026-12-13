import { NextResponse } from "next/server";
import { isAuthConfigured } from "@/lib/auth/config";
import {
  DEMO_ACCOUNTS,
  isDemoAccountsEnabled,
} from "@/lib/auth/demo-accounts";
import { isDatabaseConfigured } from "@/lib/db";

export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store" } as const;

/**
 * Lista las cuentas de 1 clic para el jurado (`DEMO_ACCOUNTS=1` y
 * `NEXT_PUBLIC_APP_ENV !== "production"`). Nunca expone contraseñas al
 * navegador: la autenticación real ocurre en `POST /api/auth/demo-login`.
 */
export function GET() {
  if (
    !isDemoAccountsEnabled() ||
    !isAuthConfigured() ||
    !isDatabaseConfigured()
  ) {
    return NextResponse.json({ accounts: [] }, { status: 404, headers: NO_STORE });
  }

  return NextResponse.json(
    {
      accounts: DEMO_ACCOUNTS.map(({ role, label, document }) => ({
        role,
        label,
        document,
      })),
    },
    { headers: NO_STORE }
  );
}
