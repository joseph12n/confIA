"use client";

import { useEffect, useState } from "react";
import { Activity, Flame, Star, Trophy } from "lucide-react";
import { LeaderboardModal } from "@/components/auth/LeaderboardModal";
import { onPracticeCompleted } from "@/components/auth/practice-event";
import { useSession } from "@/components/auth/use-session";
import { Button } from "@/components/ui";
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
  const [isLeaderboardOpen, setIsLeaderboardOpen] = useState<boolean>(false);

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
      <section className="mx-auto w-full max-w-[1440px] shrink-0 px-4 pt-3 sm:px-6 lg:px-8">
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
      shortLabel: "Prácticas",
      value: state.progress.sessions.toFixed(0),
      unit: null,
      icon: Activity,
    },
    {
      label: "Promedio personal",
      shortLabel: "Prom.",
      value: state.progress.averageScore.toFixed(1),
      unit: "/ 10",
      icon: Star,
    },
    {
      label: "Racha",
      shortLabel: "Racha",
      value: state.progress.streakDays.toFixed(0),
      unit: "días",
      icon: Flame,
    },
    {
      label: "Puntos personales",
      shortLabel: "Puntos",
      value: state.progress.points.toFixed(0),
      unit: "pts",
      icon: Trophy,
    },
  ];

  return (
    <section
      aria-labelledby="personal-progress-title"
      className="mx-auto w-full max-w-[1440px] shrink-0 px-3 pt-1.5 sm:px-6 sm:pt-3 lg:px-8"
    >
      <div className="glass-surface flex flex-col gap-1 rounded-md px-3 py-1.5 shadow-card sm:gap-2.5 sm:px-4 sm:py-3 lg:flex-row lg:flex-wrap lg:items-center lg:justify-between xl:flex-nowrap">
        <div className="flex items-center justify-between gap-2 lg:block">
          <h2
            id="personal-progress-title"
            className="font-display text-xs font-bold text-ink sm:text-sm"
          >
            Mi avance
          </h2>
          <button
            type="button"
            onClick={() => setIsLeaderboardOpen(true)}
            className="inline-flex items-center gap-1 rounded-full bg-accent-soft px-2.5 py-0.5 text-[11px] font-bold text-warning transition-colors hover:bg-warning-bg lg:hidden"
          >
            <Trophy className="h-3 w-3" strokeWidth={1.7} aria-hidden="true" />
            Ranking y cursos
          </button>
        </div>

        <div className="grid grid-cols-4 gap-2 sm:gap-5">
          {figures.map(({ label, shortLabel, value, unit, icon: Icon }) => (
            <div key={label} className="flex items-center gap-1.5 sm:gap-2">
              <Icon
                className="h-3.5 w-3.5 shrink-0 text-primary sm:h-4 sm:w-4"
                strokeWidth={1.5}
                aria-hidden="true"
              />
              <div className="min-w-0">
                <p className="truncate text-[10px] font-medium text-muted sm:text-[11px]">
                  <span className="sm:hidden">{shortLabel}</span>
                  <span className="hidden sm:inline">{label}</span>
                </p>
                <p className="tabular-nums font-display text-xs font-black leading-tight text-ink sm:text-base">
                  {value}
                  {unit ? (
                    <span className="ml-0.5 text-[10px] font-medium text-muted sm:ml-1 sm:text-xs">
                      {unit}
                    </span>
                  ) : null}
                </p>
              </div>
            </div>
          ))}
        </div>

        <span className="hidden lg:inline-flex">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => setIsLeaderboardOpen(true)}
            leadingIcon={
              <Trophy className="h-3.5 w-3.5 text-warning" strokeWidth={1.6} aria-hidden="true" />
            }
          >
            Ver ranking y cursos
          </Button>
        </span>
      </div>

      <LeaderboardModal
        open={isLeaderboardOpen}
        initialTab="courses"
        onClose={() => setIsLeaderboardOpen(false)}
      />
    </section>
  );
}
