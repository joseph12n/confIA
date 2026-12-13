"use client";

import { useEffect, useState } from "react";
import { Activity, Flame, Star, Trophy } from "lucide-react";
import { onPracticeCompleted } from "@/components/auth/practice-event";
import { useSession } from "@/components/auth/use-session";
import type { UserProgress } from "@/lib/auth/contracts";

type ProgressState =
  | { status: "loading" }
  | { status: "ready"; progress: UserProgress }
  | { status: "unavailable" }
  | { status: "empty" };

function isUserProgress(value: unknown): value is UserProgress {
  if (typeof value !== "object" || value === null) {
    return false;
  }

  const candidate = value as Record<string, unknown>;

  return (
    typeof candidate.sessions === "number" &&
    typeof candidate.averageScore === "number" &&
    typeof candidate.streakDays === "number" &&
    typeof candidate.points === "number"
  );
}

export function PersonalProgressPanel() {
  const { user, isLoading } = useSession();
  const [state, setState] = useState<ProgressState>({ status: "loading" });

  useEffect(() => {
    if (!user) {
      setState({ status: "empty" });
      return;
    }

    let isActive = true;

    async function loadProgress() {
      try {
        const response = await fetch("/api/me/progress", {
          cache: "no-store",
        });

        if (!isActive) return;

        if (response.status === 503) {
          setState({ status: "unavailable" });
          return;
        }

        if (!response.ok) {
          setState({ status: "empty" });
          return;
        }

        const payload: unknown = await response.json();
        if (!isActive) return;

        setState(
          isUserProgress(payload)
            ? { status: "ready", progress: payload }
            : { status: "empty" }
        );
      } catch {
        if (isActive) {
          setState({ status: "empty" });
        }
      }
    }

    void loadProgress();

    const stopListening = onPracticeCompleted(() => {
      void loadProgress();
    });

    function handleVisibilityChange() {
      if (document.visibilityState === "visible") {
        void loadProgress();
      }
    }

    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      isActive = false;
      stopListening();
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [user]);

  if (isLoading || !user) {
    return null;
  }

  if (state.status === "unavailable") {
    return (
      <section className="mx-auto w-full max-w-[1440px] px-4 pt-3 sm:px-6 lg:px-8">
        <div className="rounded-md border border-line bg-surface px-4 py-2.5 text-xs text-muted shadow-card">
          El progreso personal estará disponible cuando la base de datos
          compartida esté configurada. Puedes practicar con normalidad.
        </div>
      </section>
    );
  }

  if (state.status !== "ready") {
    return null;
  }

  const figures = [
    {
      label: "Prácticas completadas",
      value: state.progress.sessions.toFixed(0),
      unit: null,
      icon: Activity,
    },
    {
      label: "Promedio personal",
      value: state.progress.averageScore.toFixed(1),
      unit: "/ 10",
      icon: Star,
    },
    {
      label: "Racha",
      value: state.progress.streakDays.toFixed(0),
      unit: "días",
      icon: Flame,
    },
    {
      label: "Puntos personales",
      value: state.progress.points.toFixed(0),
      unit: "pts",
      icon: Trophy,
    },
  ];

  return (
    <section
      aria-labelledby="personal-progress-title"
      className="mx-auto w-full max-w-[1440px] px-4 pt-3 sm:px-6 lg:px-8"
    >
      <div className="glass-surface flex flex-col gap-2.5 rounded-md px-4 py-3 shadow-card lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h2
            id="personal-progress-title"
            className="font-display text-sm font-bold text-ink"
          >
            Mi avance
          </h2>
          <p className="text-[11px] text-muted">
            Visible solo para ti · /impacto sigue mostrando agregados por entidad.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-5">
          {figures.map(({ label, value, unit, icon: Icon }) => (
            <div key={label} className="flex items-center gap-2">
              <Icon
                className="h-4 w-4 shrink-0 text-primary"
                strokeWidth={1.5}
                aria-hidden="true"
              />
              <div>
                <p className="text-[11px] font-medium text-muted">{label}</p>
                <p className="tabular-nums font-display text-base font-black leading-tight text-ink">
                  {value}
                  {unit ? (
                    <span className="ml-1 text-xs font-medium text-muted">
                      {unit}
                    </span>
                  ) : null}
                </p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
