"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  Award,
  Flame,
  Loader2,
  Lock,
  RefreshCw,
  Target,
  TrendingUp,
  UserRound,
} from "lucide-react";
import { ChangePasswordForm } from "@/components/auth/ChangePasswordForm";
import {
  AuthRequestError,
  fetchProgress,
  roleLabel,
} from "@/lib/auth/client";
import { useAuthSession } from "@/lib/auth/use-session";
import type { UserProgress } from "@/lib/auth/contracts";

function formatAverage(average: number): string {
  return average.toFixed(1);
}

export default function PerfilPage() {
  const { status, user, refresh: refreshSession } = useAuthSession();
  const [progress, setProgress] = useState<UserProgress | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [expired, setExpired] = useState<boolean>(false);
  const [isLoadingProgress, setIsLoadingProgress] = useState<boolean>(false);
  const [entityName, setEntityName] = useState<string | null>(null);
  const [announcement, setAnnouncement] = useState<string>("");

  const loadProgress = useCallback(async () => {
    setIsLoadingProgress(true);
    setError(null);
    setExpired(false);
    try {
      const next = await fetchProgress();
      setProgress(next);
      setAnnouncement(
        `Panel actualizado: ${next.sessions} ${
          next.sessions === 1 ? "práctica" : "prácticas"
        }, ${next.points} puntos de confianza.`
      );
    } catch (caught) {
      setProgress(null);
      if (caught instanceof AuthRequestError && caught.status === 401) {
        setExpired(true);
      } else {
        setError(
          caught instanceof AuthRequestError
            ? caught.message
            : "No fue posible consultar tu progreso."
        );
      }
    } finally {
      setIsLoadingProgress(false);
    }
  }, []);

  useEffect(() => {
    if (status !== "authenticated") {
      setProgress(null);
      return;
    }
    void loadProgress();
  }, [status, loadProgress]);

  useEffect(() => {
    const entityId = user?.entityId;
    if (!entityId) {
      setEntityName(null);
      return;
    }

    let active = true;
    fetch("/api/entities", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { entities?: Array<{ id: string; name: string }> } | null) => {
        if (!active) return;
        const match = data?.entities?.find((entity) => entity.id === entityId);
        setEntityName(match?.name ?? null);
      })
      .catch(() => {
        if (active) setEntityName(null);
      });

    return () => {
      active = false;
    };
  }, [user?.entityId]);

  if (status === "loading") {
    return (
      <p className="flex items-center gap-2 text-sm text-[#475569]">
        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
        Consultando tu sesión...
      </p>
    );
  }

  if (status === "anonymous" || expired) {
    return (
      <section className="mx-auto flex w-full max-w-md flex-col gap-3 rounded-lg border border-[#E2E8F0] bg-white p-5 sm:p-6">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-[#1E3A8A] text-white">
            <Lock className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h1 className="text-lg font-bold tracking-tight text-[#0F172A]">
              {expired ? "Tu sesión venció" : "Inicia sesión para ver tu perfil"}
            </h1>
            <p className="text-sm text-[#475569]">
              El panel personal muestra tus propias prácticas, tu promedio y tus
              Puntos de Confianza. La práctica sigue disponible sin sesión.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href="/login"
            className="inline-flex items-center gap-1.5 rounded-md bg-[#1E3A8A] px-3 py-2 text-sm font-semibold text-white hover:bg-[#1E40AF]"
          >
            Iniciar sesión
          </Link>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 rounded-md border border-[#E2E8F0] bg-white px-3 py-2 text-sm font-medium text-[#475569] hover:bg-[#F8FAFC] hover:text-[#0F172A]"
          >
            Practicar sin sesión
          </Link>
        </div>
      </section>
    );
  }

  if (!user) {
    return null;
  }

  return (
    <div className="flex flex-col gap-4">
      <p className="sr-only" aria-live="polite">
        {announcement}
      </p>

      <section className="rounded-lg border border-[#E2E8F0] bg-white p-5 sm:p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-[#1E3A8A] text-white">
              <UserRound className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h1 className="text-lg font-bold tracking-tight text-[#0F172A]">
                {user.displayAlias}
              </h1>
              <p className="text-sm text-[#475569]">
                {roleLabel(user.role)}
                {entityName ? ` · ${entityName}` : ""}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              void refreshSession();
              void loadProgress();
            }}
            disabled={isLoadingProgress}
            className="inline-flex items-center gap-1.5 self-start rounded-md border border-[#E2E8F0] bg-white px-3 py-1.5 text-sm font-medium text-[#475569] hover:bg-[#F8FAFC] hover:text-[#0F172A] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isLoadingProgress ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
            )}
            Actualizar
          </button>
        </div>

        <div className="mt-3 min-h-[1.25rem]" aria-live="polite">
          {error ? (
            <p className="flex items-start gap-1.5 text-sm text-[#DC2626]">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{error}</span>
            </p>
          ) : null}
        </div>

        <dl className="mt-2 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-md border border-[#E2E8F0] bg-[#F8FAFC] p-3">
            <dt className="flex items-center gap-1.5 text-xs font-medium text-[#475569]">
              <Target className="h-3.5 w-3.5" aria-hidden="true" />
              Prácticas realizadas
            </dt>
            <dd className="mt-1 text-2xl font-bold tabular-nums text-[#0F172A]">
              {progress ? progress.sessions : "—"}
            </dd>
          </div>

          <div className="rounded-md border border-[#E2E8F0] bg-[#F8FAFC] p-3">
            <dt className="flex items-center gap-1.5 text-xs font-medium text-[#475569]">
              <TrendingUp className="h-3.5 w-3.5" aria-hidden="true" />
              Promedio propio
            </dt>
            <dd className="mt-1 text-2xl font-bold tabular-nums text-[#0F172A]">
              {progress ? formatAverage(progress.averageScore) : "—"}
            </dd>
          </div>

          <div className="rounded-md border border-[#E2E8F0] bg-[#F8FAFC] p-3">
            <dt className="flex items-center gap-1.5 text-xs font-medium text-[#475569]">
              <Flame className="h-3.5 w-3.5" aria-hidden="true" />
              Racha
            </dt>
            <dd className="mt-1 text-2xl font-bold tabular-nums text-[#0F172A]">
              {progress ? progress.streakDays : "—"}
              {progress ? (
                <span className="ml-1 text-sm font-medium text-[#475569]">
                  {progress.streakDays === 1 ? "día" : "días"}
                </span>
              ) : null}
            </dd>
          </div>

          <div className="rounded-md border border-[#E2E8F0] bg-white p-3">
            <dt className="flex items-center gap-1.5 text-xs font-medium text-[#475569]">
              <Award className="h-3.5 w-3.5 text-[#D97706]" aria-hidden="true" />
              Puntos de Confianza
            </dt>
            <dd className="mt-1 text-2xl font-bold tabular-nums text-[#0F172A]">
              {progress ? progress.points : "—"}
            </dd>
          </div>
        </dl>

        <p className="mt-3 text-xs text-[#475569]">
          Cada práctica suma 10 Puntos de Confianza; 15 si el promedio de la
          práctica es 7.5 o más. Solo ves tus propias cifras: sin rankings ni
          puntajes de otros compañeros.
        </p>
      </section>

      <section
        aria-labelledby="profile-change-password-title"
        className="rounded-lg border border-[#E2E8F0] bg-white p-5 sm:p-6"
      >
        <ChangePasswordForm
          idPrefix="profile-change-password"
          onChanged={() => {
            void refreshSession();
          }}
        />
      </section>
    </div>
  );
}
