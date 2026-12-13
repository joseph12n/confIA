"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRight, Loader2, ShieldCheck, Sparkles } from "lucide-react";
import { readApiError } from "@/components/auth/use-session";
import { ParticleOrb } from "@/components/interview/ParticleOrb";
import { Button } from "@/components/ui";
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

  async function submitAuthRequest(
    endpoint: string,
    payload: Record<string, string>,
    fallbackError: string
  ): Promise<void> {
    setErrorMessage(null);
    setIsSubmitting(true);

    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        cache: "no-store",
        body: JSON.stringify(payload),
      });

      if (response.ok) {
        const body = (await response.json().catch(() => null)) as {
          role?: unknown;
        } | null;
        const role = isUserRole(body?.role) ? body.role : "server";
        const requestedNext = new URLSearchParams(window.location.search).get(
          "next"
        );
        // Cada rol aterriza en su vista; `?next=` solo se respeta si el rol
        // puede ver esa ruta (ver src/lib/auth/roles.ts).
        window.location.assign(resolvePostLoginPath(role, requestedNext));
        return;
      }

      const apiError = await readApiError(response);
      setErrorMessage(apiError ?? fallbackError);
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

    await submitAuthRequest(
      "/api/auth/login",
      { document: normalizedDocument, password },
      "No fue posible iniciar sesión. Intenta de nuevo."
    );
  }

  async function handleDemoClick(account: DemoAccountOption) {
    if (isSubmitting || !demoAccess) {
      return;
    }

    setDemoLoadingRole(account.role);
    await submitAuthRequest(
      "/api/auth/demo-login",
      { role: account.role },
      "No fue posible iniciar sesión demo. Intenta de nuevo."
    );
  }

  return (
    <div className="niebla-roja min-h-[calc(100dvh-4rem)] px-5 py-8 sm:px-8 lg:py-12">
      <div className="mx-auto grid w-full max-w-5xl items-center gap-10 lg:grid-cols-[1.05fr_1fr] lg:gap-14">
        {/* Columna izquierda: identidad Marca Ciudad Bogotá + aro en reposo */}
        <section className="flex flex-col items-start gap-6">
          <div className="rounded-md bg-surface px-4 py-2.5 shadow-card">
            {/* Lockup oficial Marca Ciudad Bogotá sobre fondo blanco plano (§4.3). */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/brand/bogota-marca-ciudad.svg"
              alt="Alcaldía Mayor de Bogotá D.C."
              width={118}
              height={60}
              className="h-11 w-auto"
            />
          </div>

          <ParticleOrb
            state={isSubmitting ? "thinking" : "idle"}
            size={180}
            className="self-center lg:self-start"
          />

          <div className="max-w-lg">
            <h1 className="font-display text-4xl font-black leading-[1.04] tracking-tight text-ink sm:text-5xl">
              Practica hoy, atiende{" "}
              <span className="text-primary">mejor</span> mañana
            </h1>
            <p className="mt-4 max-w-[54ch] text-base leading-relaxed text-muted">
              Gimnasio diario de Cuidadores de la Confianza. Conversa dos
              minutos por voz o teclado y fortalece tu atención ciudadana según
              el Manual de Servicio v3.
            </p>
          </div>
        </section>

        {/* Columna derecha: acceso seguro + 1 clic jurado + anónimo */}
        <div className="flex flex-col gap-4">
          <section className="rounded-xl bg-surface p-7 shadow-raised sm:p-8">
            <div className="flex items-center gap-2.5">
              <ShieldCheck
                className="h-5 w-5 text-primary"
                strokeWidth={1.5}
                aria-hidden="true"
              />
              <h2 className="font-display text-2xl font-medium tracking-tight text-ink">
                Bienvenido de nuevo
              </h2>
            </div>
            <p className="mt-1.5 text-sm leading-relaxed text-muted">
              Ingresa con tu documento y contraseña aprovisionados por la
              Secretaría General.
            </p>

            {/*
              `method="post"`: si el formulario se envía antes de que React hidrate,
              el navegador hace un POST nativo y nunca deja documento/contraseña en
              la URL.
            */}
            <form
              onSubmit={handleSubmit}
              method="post"
              action="/login"
              noValidate
              className="mt-6 space-y-5"
            >
              <div>
                <label
                  htmlFor="login-document"
                  className="block text-xs font-semibold text-muted"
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
                  placeholder="Ej. 10203040"
                  className="tabular-nums mt-1.5 w-full border-0 border-b border-line-strong bg-transparent px-0 py-2.5 text-base text-ink placeholder:text-muted/60 focus:border-b-2 focus:border-interactive focus:outline-none"
                />
                <p
                  id="login-document-hint"
                  className="mt-1.5 text-xs text-muted"
                >
                  Entre 6 y 10 dígitos numéricos, sin puntos ni espacios.
                </p>
              </div>

              <div>
                <label
                  htmlFor="login-password"
                  className="block text-xs font-semibold text-muted"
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
                  placeholder="••••••••"
                  className="mt-1.5 w-full border-0 border-b border-line-strong bg-transparent px-0 py-2.5 text-base text-ink placeholder:text-muted/60 focus:border-b-2 focus:border-interactive focus:outline-none"
                />
              </div>

              {errorMessage ? (
                <div
                  role="alert"
                  className="rounded-sm border border-critical-border bg-critical-bg px-4 py-2.5 text-xs font-semibold text-critical"
                >
                  {errorMessage}
                </div>
              ) : null}

              <div className="flex flex-col gap-3 pt-1">
                <Button
                  type="submit"
                  variant="primary"
                  size="lg"
                  fullWidth
                  loading={isSubmitting && demoLoadingRole === null}
                  trailingIcon={
                    <ArrowRight className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
                  }
                >
                  {isSubmitting && demoLoadingRole === null
                    ? "Verificando…"
                    : "Ingresar"}
                </Button>

                <Link
                  href="/"
                  className="inline-flex min-h-11 w-full items-center justify-center rounded-full border border-line-strong bg-surface px-5 text-sm font-semibold text-ink transition-colors duration-150 ease-confia hover:border-ink/40 hover:bg-surface-muted active:scale-[0.97]"
                >
                  Continuar como anónimo
                </Link>
              </div>
            </form>
          </section>

          {demoAccess ? (
            <section
              aria-labelledby="demo-access-title"
              className="glass-surface rounded-xl p-5 shadow-card"
            >
              <div className="flex items-center gap-2">
                <Sparkles
                  className="h-4 w-4 text-primary"
                  strokeWidth={1.5}
                  aria-hidden="true"
                />
                <h3
                  id="demo-access-title"
                  className="font-display text-base font-bold text-ink"
                >
                  Acceso rápido para el jurado
                </h3>
              </div>
              <p className="mt-1 text-xs leading-relaxed text-muted">
                Un clic por rol. Son cuentas reales de la base: inician sesión
                en el servidor vía{" "}
                <code className="rounded bg-surface px-1.5 py-0.5 text-[11px] text-ink">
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
                    className="flex min-h-11 w-full items-center justify-between gap-3 rounded-full border border-primary-border bg-primary-soft px-4 py-2 text-left text-xs font-semibold text-ink transition-[background-color,border-color,transform] duration-150 ease-confia hover:border-primary hover:bg-primary-border/50 active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <span className="flex items-center gap-2">
                      {demoLoadingRole === account.role ? (
                        <Loader2
                          className="h-3.5 w-3.5 animate-spin text-primary"
                          strokeWidth={1.5}
                          aria-hidden="true"
                        />
                      ) : (
                        <ShieldCheck
                          className="h-3.5 w-3.5 text-primary"
                          strokeWidth={1.5}
                          aria-hidden="true"
                        />
                      )}
                      {account.label}
                    </span>
                    <span className="tabular-nums text-xs font-medium text-muted">
                      {account.document}
                    </span>
                  </button>
                ))}
              </div>
            </section>
          ) : null}

          <section className="rounded-md border border-line bg-surface/90 px-5 py-3.5 text-xs leading-relaxed text-muted">
            <strong className="font-semibold text-ink">
              Privacidad (Ley 1581 de 2012):
            </strong>{" "}
            el documento se usa únicamente como credencial y se guarda como hash
            irreversible, nunca en texto claro. No solicitamos correo ni
            teléfono.
          </section>
        </div>
      </div>
    </div>
  );
}
