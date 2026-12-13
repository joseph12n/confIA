import { Clock } from "lucide-react";
import { Card, SectionHeader } from "@/components/ui";
import { BASELINE_2026 } from "@/lib/baseline-2026";

/**
 * Punto de partida real (2026) frente al cual se lee lo que mide ConfIA.
 * Estático: no depende de la base de datos ni de la IA.
 */
export function Baseline2026Panel() {
  return (
    <Card padding="none" className="overflow-hidden">
      <div className="border-b border-line px-5 py-4">
        <SectionHeader
          id="baseline-2026-title"
          eyebrow={BASELINE_2026.period}
          title="Punto de partida 2026 · datos reales del programa"
          description="Cifras agregadas del seguimiento del programa, sin datos personales."
          actions={
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-canvas-subtle text-interactive">
              <Clock className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
            </span>
          }
        />
      </div>

      <dl className="grid gap-px bg-line sm:grid-cols-2 lg:grid-cols-4">
        {BASELINE_2026.stats.map((stat) => (
          <div key={stat.label} className="flex flex-col gap-1 bg-surface p-5">
            <dd className="font-display text-3xl font-semibold leading-none text-ink">
              {stat.value}
            </dd>
            <dt className="mt-1 text-sm font-semibold text-ink">{stat.label}</dt>
            <dd className="text-xs leading-relaxed text-muted">{stat.detail}</dd>
          </div>
        ))}
      </dl>

      <div className="border-t border-line px-5 py-4">
        <p className="text-sm leading-relaxed text-ink">{BASELINE_2026.entityGap}</p>
        <p className="mt-2 text-xs leading-relaxed text-muted">
          Fuente: {BASELINE_2026.source}
        </p>
      </div>
    </Card>
  );
}
