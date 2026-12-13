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

        if (!isActive) {
          return;
        }

        if (response.status === 503) {
          setState({ status: "unavailable" });
          return;
        }

        if (!response.ok) {
          setState({ status: "empty" });
          return;
        }

        const payload: unknown = await response.json();

        if (!isActive) {
          return;
        }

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
      <section className="rounded-lg border border-[#E2E8F0] bg-white px-4 py-3 text-xs text-[#475569]">
        El progreso personal estará disponible cuando la base de datos
        compartida esté configurada. Puedes practicar con normalidad.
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
    <section aria-labelledby="personal-progress-title" className="space-y-2">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2
          id="personal-progress-title"
          className="text-sm font-bold text-[#0F172A]"
        >
          Mi avance
        </h2>
        <p className="text-[11px] text-[#475569]">
          Visible solo para ti · /impacto sigue mostrando agregados por entidad.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {figures.map(({ label, value, unit, icon: Icon }) => (
          <div
            key={label}
            className="rounded-lg border border-[#E2E8F0] bg-white px-4 py-3"
          >
            <div className="flex items-center gap-1.5 text-[11px] font-medium text-[#475569]">
              <Icon className="h-3.5 w-3.5 text-[#1E3A8A]" aria-hidden="true" />
              <span>{label}</span>
            </div>
            <div className="tabular-nums mt-1 text-xl font-bold text-[#0F172A]">
              {value}
              {unit && (
                <span className="tabular-nums ml-1 text-xs font-medium text-[#475569]">
                  {unit}
                </span>
              )}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
