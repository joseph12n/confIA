"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertCircle, ArrowRight, Loader2, Lock, ShieldCheck } from "lucide-react";
import {
  AuthRequestError,
  announceSessionChange,
  documentValidationError,
  fetchSession,
  loginRequest,
  roleHomePath,
} from "@/lib/auth/client";

const AUTH_UNAVAILABLE_HINT =
  "Si estás en la demo sin variables de entorno, puedes practicar sin iniciar sesión.";

export default function LoginPage() {
  const router = useRouter();
  const [document, setDocument] = useState<string>("");
  const [password, setPassword] = useState<string>("");
  const [error, setError] = useState<string | null>(null);
  const [unavailable, setUnavailable] = useState<boolean>(false);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  useEffect(() => {
    let active = true;
    fetchSession()
      .then((user) => {
        if (!active || !user) return;
        router.replace(roleHomePath(user.role));
      })
      .catch(() => {
        // Sin sesión consultable: el formulario sigue disponible.
      });
    return () => {
      active = false;
    };
  }, [router]);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setUnavailable(false);

    const documentError = documentValidationError(document);
    if (documentError) {
      setError(documentError);
      return;
    }
    if (password.length === 0) {
      setError("Escribe tu contraseña.");
      return;
    }

    setIsSubmitting(true);
    try {
      const user = await loginRequest({ document, password });
      announceSessionChange();
      router.replace(roleHomePath(user.role));
      router.refresh();
    } catch (caught) {
      if (caught instanceof AuthRequestError && caught.status === 503) {
        setUnavailable(true);
      }
      setError(
        caught instanceof AuthRequestError
          ? caught.message
          : "No fue posible iniciar sesión."
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="mx-auto flex w-full max-w-md flex-col gap-4">
      <section className="rounded-lg border border-[#E2E8F0] bg-white p-5 sm:p-6">
        <div className="mb-4 flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-[#1E3A8A] text-white">
            <Lock className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h1 className="text-lg font-bold tracking-tight text-[#0F172A]">
              Iniciar sesión
            </h1>
            <p className="text-sm text-[#475569]">
              Accede a tu entorno con el documento y la contraseña asignados por
              tu entidad.
            </p>
          </div>
        </div>

        <form
          onSubmit={handleSubmit}
          method="post"
          noValidate
          className="flex flex-col gap-4"
        >
          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="login-document"
              className="text-sm font-medium text-[#0F172A]"
            >
              Documento de identidad
            </label>
            <input
              id="login-document"
              name="document"
              type="text"
              inputMode="numeric"
              autoComplete="username"
              pattern="[0-9]{6,10}"
              maxLength={14}
              required
              value={document}
              onChange={(event) => setDocument(event.target.value)}
              aria-invalid={error !== null}
              aria-describedby="login-document-hint login-feedback"
              className="rounded-md border border-[#E2E8F0] bg-white px-3 py-2 text-sm text-[#0F172A] tabular-nums focus:border-[#1E3A8A] focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]/30"
            />
            <p id="login-document-hint" className="text-xs text-[#475569]">
              Entre 6 y 10 dígitos. Solo se guarda un hash irreversible, nunca el
              número.
            </p>
          </div>

          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="login-password"
              className="text-sm font-medium text-[#0F172A]"
            >
              Contraseña
            </label>
            <input
              id="login-password"
              name="password"
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              aria-invalid={error !== null}
              aria-describedby="login-feedback"
              className="rounded-md border border-[#E2E8F0] bg-white px-3 py-2 text-sm text-[#0F172A] focus:border-[#1E3A8A] focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]/30"
            />
          </div>

          <div
            id="login-feedback"
            aria-live="polite"
            className="min-h-[1.25rem] text-sm"
          >
            {error ? (
              <p className="flex items-start gap-1.5 text-[#DC2626]">
                <AlertCircle
                  className="mt-0.5 h-4 w-4 shrink-0"
                  aria-hidden="true"
                />
                <span>
                  {error}
                  {unavailable ? (
                    <span className="mt-1 block text-xs text-[#475569]">
                      {AUTH_UNAVAILABLE_HINT}
                    </span>
                  ) : null}
                </span>
              </p>
            ) : null}
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="inline-flex items-center justify-center gap-2 rounded-md bg-[#1E3A8A] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#1E40AF] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isSubmitting ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : null}
            {isSubmitting ? "Verificando..." : "Entrar"}
            {!isSubmitting ? (
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            ) : null}
          </button>
        </form>

        <p className="mt-4 flex items-start gap-1.5 text-xs text-[#475569]">
          <ShieldCheck
            className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#1E3A8A]"
            aria-hidden="true"
          />
          <span>
            No hay registro público: las cuentas las crea tu entidad. Privacidad
            por diseño (Ley 1581 de 2012): no se almacenan documentos, correos ni
            teléfonos en texto plano.
          </span>
        </p>
      </section>

      <section className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-4">
        <h2 className="text-sm font-semibold text-[#0F172A]">
          ¿Demo para el jurado?
        </h2>
        <p className="mt-1 text-xs text-[#475569]">
          La práctica funciona sin sesión con un identificador anónimo. Puedes
          usarla igual y entrar después cuando tengas credenciales.
        </p>
        <Link
          href="/"
          className="mt-2 inline-flex items-center gap-1.5 text-sm font-medium text-[#1E3A8A] hover:text-[#1E40AF] hover:underline"
        >
          Practicar sin iniciar sesión
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      </section>
    </div>
  );
}
