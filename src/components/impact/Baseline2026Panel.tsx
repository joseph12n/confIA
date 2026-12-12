import { Database } from "lucide-react";
import { BASELINE_2026 } from "@/lib/baseline-2026";

/**
 * Punto de partida real (2026) frente al cual se lee lo que mide ConfIA.
 * Estático: no depende de la base de datos ni de la IA.
 */
export function Baseline2026Panel() {
  return (
    <section
      aria-labelledby="baseline-2026-title"
      className="rounded-lg border border-[#E2E8F0] bg-white p-5"
    >
      <div className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between">
        <h2
          id="baseline-2026-title"
          className="flex items-center gap-2 text-base font-bold text-[#0F172A]"
        >
          <Database className="h-4 w-4 text-[#1E3A8A]" aria-hidden="true" />
          Punto de partida 2026 · datos reales del programa
        </h2>
        <span className="text-xs text-[#475569]">{BASELINE_2026.period}</span>
      </div>

      <dl className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {BASELINE_2026.stats.map((stat) => (
          <div
            key={stat.label}
            className="rounded-md border border-[#E2E8F0] bg-[#F8FAFC] p-4"
          >
            <dt className="text-xs font-semibold text-[#475569]">{stat.label}</dt>
            <dd className="mt-1 text-2xl font-bold text-[#0F172A]">{stat.value}</dd>
            <dd className="mt-1 text-[11px] leading-snug text-[#475569]">{stat.detail}</dd>
          </div>
        ))}
      </dl>

      <p className="mt-4 text-sm text-[#0F172A]">{BASELINE_2026.entityGap}</p>
      <p className="mt-2 text-[11px] text-[#475569]">Fuente: {BASELINE_2026.source}</p>
    </section>
  );
}
