"use client";

import { useEffect, useRef, useState } from "react";
import { KeyRound, Loader2, X } from "lucide-react";
import { readApiError } from "@/components/auth/use-session";

interface ChangePasswordDialogProps {
  readonly open: boolean;
  readonly onClose: () => void;
  readonly onChanged: () => void;
}

interface ChangePasswordFormProps {
  readonly onClose: () => void;
  readonly onChanged: () => void;
}

const MIN_PASSWORD_LENGTH = 8;

export function ChangePasswordDialog({
  open,
  onClose,
  onChanged,
}: ChangePasswordDialogProps) {
  if (!open) {
    return null;
  }

  return <ChangePasswordForm onClose={onClose} onChanged={onChanged} />;
}

function ChangePasswordForm({ onClose, onChanged }: ChangePasswordFormProps) {
  const [currentPassword, setCurrentPassword] = useState<string>("");
  const [newPassword, setNewPassword] = useState<string>("");
  const [confirmation, setConfirmation] = useState<string>("");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const currentPasswordRef = useRef<HTMLInputElement | null>(null);
  const dialogRef = useRef<HTMLDialogElement | null>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) {
      return;
    }
    if (!dialog.open) {
      dialog.showModal();
    }
    return () => {
      if (dialog.open) {
        dialog.close();
      }
    };
  }, []);

  useEffect(() => {
    currentPasswordRef.current?.focus();
  }, []);

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.stopPropagation();
        onClose();
      }
    }

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (isSubmitting) {
      return;
    }

    setErrorMessage(null);

    if (newPassword.length < MIN_PASSWORD_LENGTH) {
      setErrorMessage(
        `La contraseña nueva debe tener al menos ${MIN_PASSWORD_LENGTH} caracteres.`
      );
      return;
    }

    if (newPassword === currentPassword) {
      setErrorMessage("La contraseña nueva debe ser distinta de la actual.");
      return;
    }

    if (confirmation !== newPassword) {
      setErrorMessage("La confirmación no coincide con la contraseña nueva.");
      return;
    }

    setIsSubmitting(true);

    try {
      const response = await fetch("/api/auth/change-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        cache: "no-store",
        body: JSON.stringify({ currentPassword, newPassword }),
      });

      if (response.ok) {
        onChanged();
        onClose();
        return;
      }

      const apiError = await readApiError(response);
      setErrorMessage(
        apiError ?? "No fue posible actualizar la contraseña. Intenta de nuevo."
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
    <dialog
      ref={dialogRef}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
      aria-labelledby="change-password-title"
      className="m-auto max-h-[90vh] w-full max-w-md overflow-y-auto rounded-lg border border-[#E2E8F0] bg-white p-5 backdrop:bg-[#0F172A]/40"
    >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2">
            <KeyRound className="h-4 w-4 text-[#1E3A8A]" aria-hidden="true" />
            <h2
              id="change-password-title"
              className="text-base font-bold text-[#0F172A]"
            >
              Cambiar contraseña
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar el diálogo de cambio de contraseña"
            className="rounded-md border border-[#E2E8F0] p-1 text-[#475569] hover:bg-[#F8FAFC] hover:text-[#0F172A]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <p className="mt-1.5 text-xs leading-relaxed text-[#475569]">
          Mínimo {MIN_PASSWORD_LENGTH} caracteres. La contraseña se guarda con
          hash scrypt: nadie, ni la Secretaría, puede leerla.
        </p>

        <form onSubmit={handleSubmit} noValidate className="mt-4 space-y-3.5">
          <div>
            <label
              htmlFor="change-password-current"
              className="block text-xs font-semibold text-[#0F172A]"
            >
              Contraseña actual
            </label>
            <input
              id="change-password-current"
              ref={currentPasswordRef}
              type="password"
              autoComplete="current-password"
              value={currentPassword}
              onChange={(event) => setCurrentPassword(event.target.value)}
              className="mt-1 w-full rounded-md border border-[#E2E8F0] bg-white px-3 py-2 text-sm text-[#0F172A]"
            />
          </div>

          <div>
            <label
              htmlFor="change-password-new"
              className="block text-xs font-semibold text-[#0F172A]"
            >
              Contraseña nueva
            </label>
            <input
              id="change-password-new"
              type="password"
              autoComplete="new-password"
              value={newPassword}
              onChange={(event) => setNewPassword(event.target.value)}
              aria-describedby="change-password-new-hint"
              className="mt-1 w-full rounded-md border border-[#E2E8F0] bg-white px-3 py-2 text-sm text-[#0F172A]"
            />
            <p
              id="change-password-new-hint"
              className="mt-1 text-[11px] text-[#475569]"
            >
              Al menos {MIN_PASSWORD_LENGTH} caracteres y distinta de la actual.
            </p>
          </div>

          <div>
            <label
              htmlFor="change-password-confirmation"
              className="block text-xs font-semibold text-[#0F172A]"
            >
              Confirmar contraseña nueva
            </label>
            <input
              id="change-password-confirmation"
              type="password"
              autoComplete="new-password"
              value={confirmation}
              onChange={(event) => setConfirmation(event.target.value)}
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

          <div className="flex flex-wrap justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="rounded-md border border-[#E2E8F0] px-3 py-2 text-sm font-medium text-[#475569] hover:bg-[#F8FAFC] hover:text-[#0F172A]"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="flex items-center justify-center gap-2 rounded-md bg-[#1E3A8A] px-3 py-2 text-sm font-semibold text-white hover:bg-[#1E40AF] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isSubmitting && (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              )}
              {isSubmitting ? "Guardando..." : "Guardar contraseña"}
            </button>
          </div>
      </form>
    </dialog>
  );
}
