"use client";

import { useEffect, useState } from "react";
import { Loader2, ShieldCheck, Sparkles } from "lucide-react";
import { readApiError } from "@/components/auth/use-session";
import { isUserRole, resolvePostLoginPath } from "@/lib/auth/roles";

const DOCUMENT_PATTERN = /^\d{6,10}$/;

interface DemoAccountOption {
  role: string;
  label: string;
  document: string;
}

interface DemoAccess {
  accounts: DemoAccountOption[];
}

function isDemoAccess(value: unknown): value is DemoAccess {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  const candidate = value as Record<string, unknown>;
  return (
    Array.isArray(candidate.accounts) &&
    candidate.accounts.every((account) => {
      if (typeof account !== "object" || account === null) {
        return false;
      }
      const option = account as Record<string, unknown>;
      return (
        typeof option.role === "string" &&
        typeof option.label === "string" &&
        typeof option.document === "string"
      );
    })
  );
}

export default function LoginPage() {
  const [document, setDocument] = useState<string>("");
  const [password, setPassword] = useState<string>("");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [demoAccess, setDemoAccess] = useState<DemoAccess | null>(null);
  const [demoLoadingRole, setDemoLoadingRole] = useState<string | null>(null);

  // Acceso rápido solo si el servidor lo habilita (DEMO_ACCOUNTS=1 fuera de
  // producción real). La sesión se emite en servidor vía POST /api/auth/demo-login.
  useEffect(() => {
    let isActive = true;

    fetch("/api/auth/demo-accounts", { cache: "no-store" })
      .then(async (response) => (response.ok ? await response.json() : null))
      .then((payload: unknown) => {
        if (isActive && isDemoAccess(payload) && payload.accounts.length > 0) {
          setDemoAccess(payload);
        }
      })
      .catch(() => undefined);

    return () => {
      isActive = false;
    };
  }, []);

  async function authenticate(
    normalizedDocument: string,
    passwordValue: string
  ): Promise<void> {
    setErrorMessage(null);
    setIsSubmitting(true);

    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        cache: "no-store",
        body: JSON.stringify({
          document: normalizedDocument,
          password: passwordValue,
        }),
      });

      if (response.ok) {
        const payload = (await response.json().catch(() => null)) as {
          role?: unknown;
        } | null;
        const role = isUserRole(payload?.role) ? payload.role : "server";
        const requestedNext = new URLSearchParams(window.location.search).get(
          "next"
        );
        // Cada rol aterriza en su vista; `?next=` solo se respeta si el rol
        // puede ver esa ruta (ver src/lib/auth/roles.ts).
        window.location.assign(resolvePostLoginPath(role, requestedNext));
        return;
      }

      const apiError = await readApiError(response);
      setErrorMessage(
        apiError ?? "No fue posible iniciar sesión. Intenta de nuevo."
      );
    } catch {
      setErrorMessage(
        "No fue posible conectar con el servidor. Intenta de nuevo."
      );
    } finally {
      setIsSubmitting(false);
      setDemoLoadingRole(null);
    }
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (isSubmitting) {
      return;
    }

    const normalizedDocument = document.trim();

    if (!DOCUMENT_PATTERN.test(normalizedDocument)) {
      setErrorMessage("El documento debe tener entre 6 y 10 dígitos.");
      return;
    }

    if (password.length === 0) {
      setErrorMessage("Ingresa tu contraseña.");
      return;
    }

    await authenticate(normalizedDocument, password);
  }

  async function handleDemoClick(account: DemoAccountOption) {
    if (isSubmitting || !demoAccess) {
      return;
    }

    setErrorMessage(null);
    setIsSubmitting(true);
    setDemoLoadingRole(account.role);

    try {
      const response = await fetch("/api/auth/demo-login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        cache: "no-store",
        body: JSON.stringify({ role: account.role }),
      });

      if (response.ok) {
        const payload = (await response.json().catch(() => null)) as {
          role?: unknown;
        } | null;
        const role = isUserRole(payload?.role) ? payload.role : "server";
        const requestedNext = new URLSearchParams(window.location.search).get(
          "next"
        );
        window.location.assign(resolvePostLoginPath(role, requestedNext));
        return;
      }

      const apiError = await readApiError(response);
      setErrorMessage(
        apiError ?? "No fue posible iniciar sesión demo. Intenta de nuevo."
      );
    } catch {
      setErrorMessage(
        "No fue posible conectar con el servidor. Intenta de nuevo."
      );
    } finally {
      setIsSubmitting(false);
      setDemoLoadingRole(null);
    }
  }

  return (
    <div className="mx-auto flex w-full max-w-md flex-col gap-4">
      <section className="rounded-lg border border-[#E2E8F0] bg-white p-6">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-5 w-5 text-[#1E3A8A]" aria-hidden="true" />
          <h1 className="text-lg font-bold tracking-tight text-[#0F172A]">
            Acceso seguro
          </h1>
        </div>
        <p className="mt-1.5 text-xs leading-relaxed text-[#475569]">
          Ingresa con el documento y la contraseña aprovisionados por la
          Secretaría General. No hay registro público: las cuentas se crean
          internamente.
        </p>

        {/*
          `method="post"`: si el formulario se envía antes de que React hidrate,
          el navegador hace un POST nativo y nunca deja documento/contraseña en
          la URL (un GET nativo los expondría en el historial y en los logs).
        */}
        <form
          onSubmit={handleSubmit}
          method="post"
          action="/login"
          noValidate
          className="mt-5 space-y-4"
        >
          <div>
            <label
              htmlFor="login-document"
              className="block text-xs font-semibold text-[#0F172A]"
            >
              Documento de identidad
            </label>
            <input
              id="login-document"
              name="document"
              type="text"
              inputMode="numeric"
              autoComplete="username"
              maxLength={10}
              pattern="[0-9]{6,10}"
              value={document}
              onChange={(event) => setDocument(event.target.value)}
              aria-describedby="login-document-hint"
              className="tabular-nums mt-1 w-full rounded-md border border-[#E2E8F0] bg-white px-3 py-2 text-sm text-[#0F172A]"
            />
            <p
              id="login-document-hint"
              className="mt-1 text-[11px] text-[#475569]"
            >
              Entre 6 y 10 dígitos numéricos, sin puntos ni espacios.
            </p>
          </div>

          <div>
            <label
              htmlFor="login-password"
              className="block text-xs font-semibold text-[#0F172A]"
            >
              Contraseña
            </label>
            <input
              id="login-password"
              name="password"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              className="mt-1 w-full rounded-md border border-[#E2E8F0] bg-white px-3 py-2 text-sm text-[#0F172A]"
            />
          </div>

          {errorMessage && (
            <div
              role="alert"
              className="rounded-md border border-[#FECACA] bg-[#FEF2F2] px-3 py-2 text-xs font-medium text-[#DC2626]"
            >
              {errorMessage}
            </div>
          )}

          <button
            type="submit"
            disabled={isSubmitting}
            className="flex w-full items-center justify-center gap-2 rounded-md bg-[#1E3A8A] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#1E40AF] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isSubmitting && demoLoadingRole === null && (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            )}
            {isSubmitting && demoLoadingRole === null
              ? "Verificando..."
              : "Ingresar"}
          </button>
        </form>
      </section>

      {demoAccess ? (
        <section
          aria-labelledby="demo-access-title"
          className="rounded-lg border border-[#BFDBFE] bg-[#EFF6FF] p-4"
        >
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-[#1E3A8A]" aria-hidden="true" />
            <h2
              id="demo-access-title"
              className="text-sm font-semibold text-[#0F172A]"
            >
              Acceso rápido para el jurado
            </h2>
          </div>
          <p className="mt-1 text-[11px] leading-relaxed text-[#475569]">
            Un clic por rol. Son cuentas reales de la base: inician sesión vía{" "}
            <code className="rounded bg-white px-1 py-0.5 text-[10px]">
              /api/auth/demo-login
            </code>{" "}
            y cada rol ve solo su vista.
          </p>

          <div className="mt-3 flex flex-col gap-2">
            {demoAccess.accounts.map((account) => (
              <button
                key={account.role}
                type="button"
                onClick={() => handleDemoClick(account)}
                disabled={isSubmitting}
                className="flex min-h-11 w-full items-center justify-between gap-2 rounded-md border border-[#BFDBFE] bg-white px-3 py-2 text-left text-xs font-semibold text-[#0F172A] hover:border-[#1E3A8A] disabled:cursor-not-allowed disabled:opacity-60"
              >
                <span className="flex items-center gap-2">
                  {demoLoadingRole === account.role ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  ) : (
                    <ShieldCheck
                      className="h-3.5 w-3.5 text-[#1E3A8A]"
                      aria-hidden="true"
                    />
                  )}
                  {account.label}
                </span>
                <span className="tabular-nums text-[11px] font-normal text-[#475569]">
                  {account.document}
                </span>
              </button>
            ))}
          </div>
        </section>
      ) : null}

      <section className="rounded-lg border border-[#E2E8F0] bg-white px-4 py-3 text-[11px] leading-relaxed text-[#475569]">
        <strong className="text-[#0F172A]">
          Privacidad (Ley 1581 de 2012):
        </strong>{" "}
        el documento se usa únicamente como credencial y se guarda como hash
        irreversible, nunca en texto claro. No solicitamos correo, teléfono ni
        ningún otro dato personal.
      </section>
    </div>
  );
}
