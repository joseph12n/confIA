"use client";

import { useState } from "react";
import { Loader2, ShieldCheck } from "lucide-react";
import { readApiError } from "@/components/auth/use-session";

const DOCUMENT_PATTERN = /^\d{6,10}$/;

export default function LoginPage() {
  const [document, setDocument] = useState<string>("");
  const [password, setPassword] = useState<string>("");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (isSubmitting) {
      return;
    }

    setErrorMessage(null);

    const normalizedDocument = document.trim();

    if (!DOCUMENT_PATTERN.test(normalizedDocument)) {
      setErrorMessage("El documento debe tener entre 6 y 10 dígitos.");
      return;
    }

    if (password.length === 0) {
      setErrorMessage("Ingresa tu contraseña.");
      return;
    }

    setIsSubmitting(true);

    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        cache: "no-store",
        body: JSON.stringify({
          document: normalizedDocument,
          password,
        }),
      });

      if (response.ok) {
        window.location.assign("/");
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

        <form onSubmit={handleSubmit} noValidate className="mt-5 space-y-4">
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
            {isSubmitting && (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            )}
            {isSubmitting ? "Verificando..." : "Ingresar"}
          </button>
        </form>
      </section>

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
