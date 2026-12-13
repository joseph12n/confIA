"use client";

import { useEffect, useRef, useState } from "react";
import { AlertCircle, CheckCircle2, Loader2, KeyRound } from "lucide-react";
import {
  AuthRequestError,
  announceSessionChange,
  changePasswordRequest,
  newPasswordValidationError,
} from "@/lib/auth/client";

interface ChangePasswordFormProps {
  /** Prefijo único para los id del formulario; evita colisiones si hay dos instancias. */
  idPrefix: string;
  /** Se invoca cuando el endpoint confirma el cambio y la sesión ya es válida. */
  onChanged?: () => void;
  /** Permite cerrar el panel desde el formulario (por ejemplo, en el header). */
  onCancel?: () => void;
}

const SUCCESS_MESSAGE = "Contraseña actualizada. La alerta ya no volverá a aparecer.";

export function ChangePasswordForm({
  idPrefix,
  onChanged,
  onCancel,
}: ChangePasswordFormProps) {
  const [currentPassword, setCurrentPassword] = useState<string>("");
  const [newPassword, setNewPassword] = useState<string>("");
  const [confirmPassword, setConfirmPassword] = useState<string>("");
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const currentInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    currentInputRef.current?.focus();
  }, []);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSuccess(null);

    const validationError =
      newPasswordValidationError(newPassword, currentPassword) ??
      (newPassword !== confirmPassword
        ? "La confirmación no coincide con la contraseña nueva."
        : null);

    if (validationError) {
      setError(validationError);
      return;
    }

    setIsSubmitting(true);
    try {
      await changePasswordRequest({ currentPassword, newPassword });
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setSuccess(SUCCESS_MESSAGE);
      announceSessionChange();
      onChanged?.();
    } catch (caught) {
      setError(
        caught instanceof AuthRequestError
          ? caught.message
          : "No fue posible cambiar la contraseña."
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      method="post"
      noValidate
      className="flex flex-col gap-3"
    >
      <div className="flex items-center gap-2">
        <KeyRound className="h-4 w-4 shrink-0 text-[#1E3A8A]" aria-hidden="true" />
        <h2
          id={`${idPrefix}-title`}
          className="text-sm font-semibold text-[#0F172A]"
        >
          Cambiar contraseña
        </h2>
      </div>

      <p className="text-xs text-[#475569]">
        Usa al menos 8 caracteres. La contraseña temporal sirve para practicar,
        pero recomendamos cambiarla.
      </p>

      <div className="flex flex-col gap-3 sm:flex-row">
        <div className="flex flex-1 flex-col gap-1">
          <label
            htmlFor={`${idPrefix}-current-password`}
            className="text-xs font-medium text-[#475569]"
          >
            Contraseña actual
          </label>
          <input
            ref={currentInputRef}
            id={`${idPrefix}-current-password`}
            name="currentPassword"
            type="password"
            autoComplete="current-password"
            required
            value={currentPassword}
            onChange={(event) => setCurrentPassword(event.target.value)}
            aria-invalid={error !== null}
            aria-describedby={`${idPrefix}-feedback`}
            className="rounded-md border border-[#E2E8F0] bg-white px-3 py-2 text-sm text-[#0F172A] focus:border-[#1E3A8A] focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]/30"
          />
        </div>

        <div className="flex flex-1 flex-col gap-1">
          <label
            htmlFor={`${idPrefix}-new-password`}
            className="text-xs font-medium text-[#475569]"
          >
            Contraseña nueva
          </label>
          <input
            id={`${idPrefix}-new-password`}
            name="newPassword"
            type="password"
            autoComplete="new-password"
            required
            minLength={8}
            maxLength={200}
            value={newPassword}
            onChange={(event) => setNewPassword(event.target.value)}
            aria-invalid={error !== null}
            aria-describedby={`${idPrefix}-feedback`}
            className="rounded-md border border-[#E2E8F0] bg-white px-3 py-2 text-sm text-[#0F172A] focus:border-[#1E3A8A] focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]/30"
          />
        </div>

        <div className="flex flex-1 flex-col gap-1">
          <label
            htmlFor={`${idPrefix}-confirm-password`}
            className="text-xs font-medium text-[#475569]"
          >
            Confirmar contraseña nueva
          </label>
          <input
            id={`${idPrefix}-confirm-password`}
            name="confirmPassword"
            type="password"
            autoComplete="new-password"
            required
            minLength={8}
            maxLength={200}
            value={confirmPassword}
            onChange={(event) => setConfirmPassword(event.target.value)}
            aria-invalid={error !== null}
            aria-describedby={`${idPrefix}-feedback`}
            className="rounded-md border border-[#E2E8F0] bg-white px-3 py-2 text-sm text-[#0F172A] focus:border-[#1E3A8A] focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]/30"
          />
        </div>
      </div>

      <div
        id={`${idPrefix}-feedback`}
        aria-live="polite"
        className="min-h-[1.25rem] text-xs"
      >
        {error ? (
          <p className="flex items-start gap-1.5 text-[#DC2626]">
            <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </p>
        ) : null}
        {success ? (
          <p className="flex items-start gap-1.5 text-[#059669]">
            <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{success}</span>
          </p>
        ) : null}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="submit"
          disabled={isSubmitting}
          className="inline-flex items-center gap-2 rounded-md bg-[#1E3A8A] px-3 py-2 text-sm font-semibold text-white hover:bg-[#1E40AF] disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isSubmitting ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          ) : null}
          {isSubmitting ? "Guardando..." : "Guardar contraseña"}
        </button>
        {onCancel ? (
          <button
            type="button"
            onClick={onCancel}
            className="rounded-md border border-[#E2E8F0] bg-white px-3 py-2 text-sm font-medium text-[#475569] hover:bg-[#F8FAFC] hover:text-[#0F172A]"
          >
            Cerrar
          </button>
        ) : null}
      </div>
    </form>
  );
}
