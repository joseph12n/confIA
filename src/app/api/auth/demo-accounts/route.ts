import { NextResponse } from "next/server";
import { isAuthConfigured } from "@/lib/auth/config";
import { DEMO_ACCOUNTS } from "@/lib/auth/demo-accounts";
import { isDatabaseConfigured } from "@/lib/db";

export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store" } as const;

/**
 * Acceso rápido de 1 clic para la demo (solo desarrollo).
 *
 * Devuelve documento y contraseña de las cuentas sembradas por
 * `pnpm db:demo-users` para que el formulario pueda iniciar sesión **por el
 * mismo endpoint real** (`POST /api/auth/login`), sin credenciales literales en
 * el bundle. Requiere `DEMO_ACCOUNTS=1` y nunca responde en producción.
 */
export async function GET() {
  const isEnabled =
    process.env.DEMO_ACCOUNTS === "1" && process.env.NODE_ENV !== "production";
  const password = process.env.DEMO_USER_PASSWORD?.trim() ?? "";

  if (
    !isEnabled ||
    password.length < 8 ||
    !isAuthConfigured() ||
    !isDatabaseConfigured()
  ) {
    return NextResponse.json({ accounts: [] }, { status: 404, headers: NO_STORE });
  }

  return NextResponse.json(
    {
      password,
      accounts: DEMO_ACCOUNTS.map(({ role, label, document }) => ({
        role,
        label,
        document,
      })),
    },
    { headers: NO_STORE }
  );
}
