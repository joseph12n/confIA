"use client";

import { useEffect, useRef, useState } from "react";
import {
  Award,
  BookOpen,
  Flame,
  Medal,
  ShieldCheck,
  Sparkles,
  Star,
  Trophy,
  X,
} from "lucide-react";
import {
  Alert,
  Badge,
  Button,
  IconButton,
  SegmentedControl,
  Skeleton,
} from "@/components/ui";
import { cn } from "@/lib/cn";
import type {
  LeaderboardEntry,
  LeaderboardResponse,
  PersonalDashboard,
} from "@/lib/leaderboard";

type TabId = "courses" | "ranking";

const TAB_OPTIONS = [
  {
    value: "courses",
    label: "Mi avance y cursos",
    icon: <BookOpen className="h-3.5 w-3.5" strokeWidth={1.6} aria-hidden="true" />,
  },
  {
    value: "ranking",
    label: "Cuadro de Honor",
    icon: <Trophy className="h-3.5 w-3.5" strokeWidth={1.6} aria-hidden="true" />,
  },
] as const;

const COMPETENCY_ROWS = [
  { key: "empathy", label: "Empatía (Contener)" },
  { key: "clarity", label: "Claridad (Hacer)" },
  { key: "deescalation", label: "Desescalamiento (Reaccionar)" },
  { key: "resolution", label: "Resolución P2.9 (Solucionar)" },
] as const;

const PODIUM_BADGE: Record<number, string> = {
  1: "border-warning-border bg-accent-soft text-warning",
  2: "border-interactive/25 bg-interactive-soft text-interactive",
  3: "border-positive-border bg-positive-bg text-positive",
};

function PersonalCoursesTab({
  personal,
}: Readonly<{ personal: PersonalDashboard }>) {
  return (
    <div className="flex flex-col gap-5">
      <div className="grid gap-3 sm:grid-cols-4">
        <div className="rounded-md border border-line bg-surface p-3.5">
          <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-muted">
            Nivel actual
          </p>
          <p className="mt-1 flex items-center gap-1.5 font-display text-base font-bold text-ink">
            <Award className="h-4 w-4 text-primary" strokeWidth={1.6} aria-hidden="true" />
            {personal.tier}
          </p>
        </div>
        <div className="rounded-md border border-line bg-surface p-3.5">
          <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-muted">
            Cursos superados
          </p>
          <p className="tabular-nums mt-1 font-display text-lg font-black text-ink">
            {personal.passedLevels}
            <span className="ml-1 text-xs font-medium text-muted">
              / {personal.totalLevels}
            </span>
          </p>
        </div>
        <div className="rounded-md border border-line bg-surface p-3.5">
          <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-muted">
            Promedio personal
          </p>
          <p className="tabular-nums mt-1 flex items-center gap-1 font-display text-lg font-black text-ink">
            <Star className="h-4 w-4 text-warning" strokeWidth={1.6} aria-hidden="true" />
            {personal.averageScore.toFixed(1)}
            <span className="text-xs font-medium text-muted">/ 10</span>
          </p>
        </div>
        <div className="rounded-md border border-line bg-surface p-3.5">
          <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-muted">
            Racha diaria
          </p>
          <p className="tabular-nums mt-1 flex items-center gap-1 font-display text-lg font-black text-ink">
            <Flame className="h-4 w-4 text-primary" strokeWidth={1.6} aria-hidden="true" />
            {personal.streakDays}
            <span className="text-xs font-medium text-muted">días</span>
          </p>
        </div>
      </div>

      <div>
        <h3 className="font-display text-base font-bold text-ink">
          Avance por entidad distrital
        </h3>
        <p className="mt-0.5 text-xs text-muted">
          Cada nivel superado con ≥ 8.0 / 10 desbloquea el siguiente caso de atención.
        </p>
        <div className="mt-3 grid gap-3 sm:grid-cols-3">
          {personal.entityProgress.map((item) => (
            <div
              key={item.entityId}
              className="flex flex-col justify-between gap-2.5 rounded-md border border-line bg-surface p-4"
            >
              <div>
                <p className="text-sm font-bold text-ink">{item.entityName}</p>
                <p className="tabular-nums mt-1 text-xs text-muted">
                  {item.passedLevels} de {item.totalLevels} niveles · {item.sessions} prácticas
                </p>
              </div>
              <div className="flex flex-col gap-1.5">
                <div className="h-2 w-full overflow-hidden rounded-full bg-surface-muted">
                  <div
                    className="h-full rounded-full bg-primary transition-[width] duration-300"
                    style={{ width: `${item.progressPercent}%` }}
                  />
                </div>
                <div className="flex items-center justify-between text-[11px] text-muted">
                  <span className="tabular-nums font-semibold text-ink">
                    {item.progressPercent}% completado
                  </span>
                  <span className="tabular-nums">
                    Prom. {item.averageScore.toFixed(1)}
                  </span>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="rounded-md border border-line bg-surface p-4">
        <h3 className="font-display text-base font-bold text-ink">
          Tus 4 competencias del servicio
        </h3>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          {COMPETENCY_ROWS.map(({ key, label }) => {
            const score = personal.competencyAverages[key];
            const width = Math.min(100, Math.round((score / 10) * 100));
            return (
              <div key={key} className="flex flex-col gap-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-ink">{label}</span>
                  <span className="tabular-nums font-bold text-interactive">
                    {score.toFixed(1)} / 10
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-surface-muted">
                  <div
                    className="h-full rounded-full bg-interactive transition-[width] duration-300"
                    style={{ width: `${width}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function PodiumCard({ entry }: Readonly<{ entry: LeaderboardEntry }>) {
  const accent = PODIUM_BADGE[entry.rank] ?? "border-line bg-surface text-ink";
  return (
    <div
      className={cn(
        "flex flex-col gap-2 rounded-md border p-4 shadow-card",
        accent,
        entry.isCurrentUser ? "ring-2 ring-primary/40" : ""
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="tabular-nums inline-flex items-center gap-1 text-xs font-bold uppercase tracking-[0.08em]">
          <Medal className="h-4 w-4" strokeWidth={1.7} aria-hidden="true" />
          Puesto #{entry.rank}
        </span>
        <span className="tabular-nums rounded-full bg-surface px-2.5 py-0.5 text-xs font-black text-ink">
          {entry.points} pts
        </span>
      </div>
      <p className="truncate font-display text-base font-bold text-ink">
        {entry.alias}
      </p>
      <p className="truncate text-xs text-muted">{entry.entityName}</p>
      <div className="flex items-center justify-between border-t border-line/60 pt-2 text-[11px] font-semibold text-ink">
        <span className="tabular-nums">{entry.passedLevels} niveles</span>
        <span className="tabular-nums">Prom. {entry.averageScore.toFixed(1)}</span>
      </div>
    </div>
  );
}

function RankingTableTab({
  entries,
}: Readonly<{ entries: readonly LeaderboardEntry[] }>) {
  if (entries.length === 0) {
    return (
      <div className="rounded-md border border-line bg-surface p-6 text-center text-sm text-muted">
        Aún no hay prácticas evaluadas registradas para el Cuadro de Honor.
      </div>
    );
  }

  const topThree = entries.slice(0, 3);

  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-3 sm:grid-cols-3">
        {topThree.map((entry) => (
          <PodiumCard key={`podium-${entry.rank}-${entry.alias}`} entry={entry} />
        ))}
      </div>

      <div className="overflow-x-auto rounded-md border border-line bg-surface">
        <table className="w-full min-w-[560px] border-collapse text-left text-sm">
          <thead className="border-b border-line bg-surface-muted text-xs uppercase tracking-[0.12em] text-muted">
            <tr>
              <th scope="col" className="px-4 py-3 font-semibold">#</th>
              <th scope="col" className="px-4 py-3 font-semibold">Alias</th>
              <th scope="col" className="px-4 py-3 font-semibold">Entidad</th>
              <th scope="col" className="px-4 py-3 text-right font-semibold">Superados</th>
              <th scope="col" className="px-4 py-3 text-right font-semibold">Promedio</th>
              <th scope="col" className="px-4 py-3 text-right font-semibold">Puntos</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {entries.map((entry) => (
              <tr
                key={`row-${entry.rank}-${entry.alias}`}
                className={cn(
                  "hover:bg-surface-muted",
                  entry.isCurrentUser ? "bg-primary-soft/45 font-semibold" : ""
                )}
              >
                <td className="tabular-nums px-4 py-3 font-bold text-ink">
                  {entry.rank}
                </td>
                <td className="px-4 py-3 text-ink">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span>{entry.alias}</span>
                    {entry.isCurrentUser ? (
                      <Badge tone="interactive">Tú</Badge>
                    ) : null}
                  </div>
                </td>
                <td className="px-4 py-3 text-xs text-muted">{entry.entityName}</td>
                <td className="tabular-nums px-4 py-3 text-right text-ink">
                  {entry.passedLevels}
                </td>
                <td className="tabular-nums px-4 py-3 text-right text-ink">
                  {entry.averageScore.toFixed(1)}
                </td>
                <td className="tabular-nums px-4 py-3 text-right font-bold text-primary">
                  {entry.points} pts
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export interface LeaderboardModalProps {
  readonly open: boolean;
  readonly initialTab?: TabId;
  readonly onClose: () => void;
}

export function LeaderboardModal({
  open,
  initialTab = "courses",
  onClose,
}: Readonly<LeaderboardModalProps>) {
  const [activeTab, setActiveTab] = useState<TabId>(initialTab);
  const [data, setData] = useState<LeaderboardResponse | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!open) return;
    setActiveTab(initialTab);
    const previousFocus =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    dialogRef.current?.focus();

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onCloseRef.current();
      }
    };
    document.addEventListener("keydown", onKeyDown);

    return () => {
      document.removeEventListener("keydown", onKeyDown);
      previousFocus?.focus();
    };
  }, [initialTab, open]);

  useEffect(() => {
    if (!open) return;
    let active = true;
    setIsLoading(true);
    setError(null);

    fetch("/api/leaderboard", { cache: "no-store" })
      .then((res) => {
        if (!res.ok) throw new Error("No se pudo cargar el Cuadro de Honor.");
        return res.json() as Promise<LeaderboardResponse>;
      })
      .then((payload) => {
        if (active) setData(payload);
      })
      .catch(() => {
        if (active) setError("No fue posible consultar el tablero de progreso.");
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [open]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center bg-ink/45 p-0 backdrop-blur-[2px] sm:items-center sm:p-6">
      <div
        aria-hidden="true"
        className="absolute inset-0"
        onClick={onClose}
      />
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="leaderboard-modal-title"
        tabIndex={-1}
        className="relative flex max-h-[90dvh] w-full max-w-4xl flex-col overflow-hidden rounded-t-xl bg-surface shadow-pop outline-none sm:rounded-xl"
      >
        <div className="niebla-roja flex items-start justify-between gap-4 border-b border-line px-5 py-4 sm:px-6">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 rounded-full bg-accent-soft px-2.5 py-0.5 text-[11px] font-bold text-warning">
                <Sparkles className="h-3 w-3" strokeWidth={1.7} aria-hidden="true" />
                {data?.personal.tier ?? "Progreso"}
              </span>
              {data?.personal.rank ? (
                <span className="tabular-nums rounded-full bg-surface px-2.5 py-0.5 text-[11px] font-semibold text-interactive">
                  Puesto #{data.personal.rank} de {data.personal.totalParticipants}
                </span>
              ) : null}
            </div>
            <h2
              id="leaderboard-modal-title"
              className="mt-1.5 font-display text-xl font-black tracking-tight text-ink sm:text-2xl"
            >
              {data ? `${data.personal.alias} · Tablero de Cuidadores` : "Cuadro de Honor y Cursos"}
            </h2>
            {data?.personal.nextTierLabel ? (
              <p className="tabular-nums mt-0.5 text-xs text-muted">
                Tienes {data.personal.points} pts · Faltan {data.personal.pointsToNextTier} pts para{" "}
                <strong className="text-ink">{data.personal.nextTierLabel}</strong>
              </p>
            ) : null}
          </div>

          <IconButton
            label="Cerrar tablero personal"
            variant="surface"
            onClick={onClose}
            icon={<X className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />}
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line bg-surface-muted px-5 py-3 sm:px-6">
          <SegmentedControl
            name="leaderboard-tab"
            ariaLabel="Vista del tablero personal"
            options={TAB_OPTIONS}
            value={activeTab}
            onChange={setActiveTab}
          />
          {data?.personal.nextTierLabel ? (
            <div className="flex items-center gap-2 text-xs text-muted">
              <div className="h-2 w-28 overflow-hidden rounded-full bg-surface">
                <div
                  className="h-full rounded-full bg-primary"
                  style={{ width: `${data.personal.tierProgressPercent}%` }}
                />
              </div>
              <span className="tabular-nums font-semibold text-ink">
                {data.personal.tierProgressPercent}%
              </span>
            </div>
          ) : null}
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-5 sm:px-6">
          {isLoading ? (
            <div className="flex flex-col gap-3">
              <Skeleton className="h-24 w-full" />
              <Skeleton className="h-48 w-full" />
            </div>
          ) : null}

          {!isLoading && error ? (
            <Alert tone="critical" role="alert">
              {error}
            </Alert>
          ) : null}

          {!isLoading && !error && data && activeTab === "courses" ? (
            <PersonalCoursesTab personal={data.personal} />
          ) : null}

          {!isLoading && !error && data && activeTab === "ranking" ? (
            <RankingTableTab entries={data.entries} />
          ) : null}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line bg-surface-muted px-5 py-3 sm:px-6">
          <p className="flex items-center gap-1.5 text-[11px] text-muted">
            <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-positive" strokeWidth={1.6} aria-hidden="true" />
            Ley 1581: solo se muestran alias de práctica y puntajes; nunca documentos ni datos personales.
          </p>
          <Button type="button" variant="secondary" size="sm" onClick={onClose}>
            Volver a la cabina
          </Button>
        </div>
      </div>
    </div>
  );
}
