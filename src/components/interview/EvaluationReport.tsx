"use client";

import { AlertTriangle, Award, CheckCircle2, RotateCcw, Sparkles } from "lucide-react";
import type { CompetencyKey, EvaluateResponse } from "@/lib/schemas";
import { COMPETENCY_META, getScoreBand } from "@/lib/scoring";

interface EvaluationReportProps {
  evaluation: EvaluateResponse;
  onReset: () => void;
}

const BAND_STYLES = {
  positive: {
    badge: "bg-[#ECFDF5] text-[#059669] border-[#A7F3D0]",
    bar: "bg-[#059669]",
    label: "Sólido",
  },
  intermediate: {
    badge: "bg-[#FFFBEB] text-[#D97706] border-[#FDE68A]",
    bar: "bg-[#D97706]",
    label: "En desarrollo",
  },
  critical: {
    badge: "bg-[#FEF2F2] text-[#DC2626] border-[#FECACA]",
    bar: "bg-[#DC2626]",
    label: "Brecha crítica",
  },
} as const;

export function EvaluationReport({
  evaluation,
  onReset,
}: EvaluationReportProps) {
  const overallBand = getScoreBand(evaluation.overallScore);
  const competencyKeys: CompetencyKey[] = [
    "empathy",
    "clarity",
    "deescalation",
    "resolution",
  ];

  return (
    <section
      aria-label="Reporte del Evaluador de Confianza"
      className="space-y-6 rounded-lg border border-[#E2E8F0] bg-white p-6"
    >
      <div className="flex flex-col gap-4 border-b border-[#E2E8F0] pb-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded border border-[#E2E8F0] bg-[#F8FAFC] px-2 py-0.5 text-xs font-medium text-[#475569]">
              Evaluador:{" "}
              {evaluation.evaluationEngine === "gemini"
                ? "Gemini (Calibrado)"
                : "Mock local"}
            </span>
            <span className="text-xs text-[#475569]">
              {evaluation.entityName} · {evaluation.serverName}
            </span>
          </div>
          <h2 className="mt-1.5 text-xl font-bold text-[#0F172A]">
            Resultado de Micro-Práctica
          </h2>
          <p className="mt-1 text-sm text-[#475569]">
            {evaluation.feedback.summary}
          </p>
        </div>

        <div className="flex items-center gap-4">
          <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-4 py-2.5 text-right">
            <div className="text-[11px] font-semibold uppercase tracking-wide text-[#475569]">
              Puntaje Global
            </div>
            <div className="tabular-nums text-2xl font-bold text-[#0F172A]">
              {evaluation.overallScore.toFixed(1)}
              <span className="text-sm font-normal text-[#475569]"> / 10</span>
            </div>
            <span
              className={`mt-1 inline-block rounded border px-2 py-0.5 text-[11px] font-semibold ${BAND_STYLES[overallBand].badge}`}
            >
              {BAND_STYLES[overallBand].label}
            </span>
          </div>

          <button
            type="button"
            onClick={onReset}
            className="inline-flex items-center gap-2 rounded-md border border-[#E2E8F0] bg-white px-3.5 py-2 text-sm font-medium text-[#0F172A] hover:bg-[#F8FAFC]"
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            Nueva práctica
          </button>
        </div>
      </div>

      {/* Puntos de Confianza ganados en la sesión (cuando hay sesión autenticada) */}
      {evaluation.pointsAwarded && (
        <div className="flex flex-col gap-2 rounded-md border border-[#A7F3D0] bg-[#ECFDF5] px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-2.5">
            <Award
              className="mt-0.5 h-5 w-5 shrink-0 text-[#059669]"
              aria-hidden="true"
            />
            <div>
              <div className="tabular-nums text-sm font-bold text-[#0F172A]">
                +{evaluation.pointsAwarded.earned} Puntos de Confianza
              </div>
              <div className="mt-0.5 flex flex-wrap gap-x-3 gap-y-1 text-xs text-[#475569]">
                {evaluation.pointsAwarded.breakdown.map((item, idx) => (
                  <span key={idx}>{item}</span>
                ))}
              </div>
            </div>
          </div>
          <div className="tabular-nums text-xs font-semibold text-[#059669]">
            Total acumulado: {evaluation.pointsAwarded.userTotalPoints} pts · Racha{" "}
            {evaluation.pointsAwarded.streakDays}d
          </div>
        </div>
      )}

      {/* 4 Competencias alineadas a FT-177 y Manual v3 */}
      <div>
        <h3 className="text-sm font-semibold text-[#0F172A]">
          4 Ejes del Modelo de Servicio (FT-177 · Manual v3)
        </h3>
        <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {competencyKeys.map((key) => {
            const meta = COMPETENCY_META[key];
            const score = evaluation.scores[key];
            const band = getScoreBand(score);
            const widthPct = Math.min(100, Math.max(10, score * 10));

            return (
              <div
                key={key}
                className="rounded-md border border-[#E2E8F0] bg-[#F8FAFC] p-3.5"
              >
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold uppercase tracking-wide text-[#1E3A8A]">
                    Eje {meta.axis}
                  </span>
                  <span
                    className={`tabular-nums rounded border px-1.5 py-0.5 text-xs font-bold ${BAND_STYLES[band].badge}`}
                  >
                    {score.toFixed(1)}
                  </span>
                </div>
                <div className="mt-1 text-sm font-semibold text-[#0F172A]">
                  {meta.shortLabel}
                </div>
                <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[#E2E8F0]">
                  <div
                    className={`h-full ${BAND_STYLES[band].bar}`}
                    style={{ width: `${widthPct}%` }}
                  />
                </div>
                <p className="mt-2 text-xs leading-relaxed text-[#475569]">
                  {meta.description}
                </p>
              </div>
            );
          })}
        </div>
      </div>

      {/* 2 Alertas binarias (>= 0.6) */}
      <div className="grid gap-3 sm:grid-cols-2">
        <div
          className={`flex items-start gap-3 rounded-md border p-3.5 ${
            evaluation.flags.defensiveToneActive
              ? "border-[#FECACA] bg-[#FEF2F2]"
              : "border-[#A7F3D0] bg-[#ECFDF5]"
          }`}
        >
          {evaluation.flags.defensiveToneActive ? (
            <AlertTriangle
              className="mt-0.5 h-5 w-5 shrink-0 text-[#DC2626]"
              aria-hidden="true"
            />
          ) : (
            <CheckCircle2
              className="mt-0.5 h-5 w-5 shrink-0 text-[#059669]"
              aria-hidden="true"
            />
          )}
          <div>
            <div className="flex items-center gap-2 text-sm font-semibold text-[#0F172A]">
              <span>Alerta tono defensivo</span>
              <span className="tabular-nums text-xs font-medium text-[#475569]">
                (p = {evaluation.flags.defensiveToneProb.toFixed(2)})
              </span>
            </div>
            <p className="mt-0.5 text-xs text-[#475569]">
              {evaluation.flags.defensiveToneActive
                ? "Detectado riesgo de respuesta cortante o transferencia de culpa."
                : "Sin tono defensivo ni evasión de responsabilidad."}
            </p>
          </div>
        </div>

        <div
          className={`flex items-start gap-3 rounded-md border p-3.5 ${
            evaluation.flags.noClearRouteActive
              ? "border-[#FECACA] bg-[#FEF2F2]"
              : "border-[#A7F3D0] bg-[#ECFDF5]"
          }`}
        >
          {evaluation.flags.noClearRouteActive ? (
            <AlertTriangle
              className="mt-0.5 h-5 w-5 shrink-0 text-[#DC2626]"
              aria-hidden="true"
            />
          ) : (
            <CheckCircle2
              className="mt-0.5 h-5 w-5 shrink-0 text-[#059669]"
              aria-hidden="true"
            />
          )}
          <div>
            <div className="flex items-center gap-2 text-sm font-semibold text-[#0F172A]">
              <span>Alerta confirmación P2.9 / ruta clara</span>
              <span className="tabular-nums text-xs font-medium text-[#475569]">
                (p = {evaluation.flags.noClearRouteProb.toFixed(2)})
              </span>
            </div>
            <p className="mt-0.5 text-xs text-[#475569]">
              {evaluation.flags.noClearRouteActive
                ? "Faltó confirmar comprensión del ciudadano o entregar paso accionable."
                : "Ruta concreta entregada y comprensión ciudadana confirmada."}
            </p>
          </div>
        </div>
      </div>

      {/* Tabla comparativa: Lo que dijiste vs Cómo decirlo mejor */}
      {evaluation.feedback.comparisons.length > 0 && (
        <div>
          <h3 className="text-sm font-semibold text-[#0F172A]">
            Lo que dijiste vs. Cómo decirlo mejor
          </h3>
          <div className="mt-2 overflow-x-auto rounded-md border border-[#E2E8F0]">
            <table className="w-full border-collapse text-left text-sm">
              <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-xs uppercase text-[#475569]">
                <tr>
                  <th className="px-4 py-2.5 font-semibold">Lo que dijiste</th>
                  <th className="px-4 py-2.5 font-semibold">
                    Cómo decirlo mejor
                  </th>
                  <th className="px-4 py-2.5 font-semibold">Por qué funciona</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {evaluation.feedback.comparisons.map((item, idx) => (
                  <tr key={idx} className="align-top">
                    <td className="px-4 py-3 text-[#475569]">
                      &ldquo;{item.said}&rdquo;
                    </td>
                    <td className="px-4 py-3 font-medium text-[#0F172A]">
                      &ldquo;{item.better}&rdquo;
                    </td>
                    <td className="px-4 py-3 text-xs text-[#475569]">
                      {item.why}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Micro-hábito accionable */}
      <div className="flex items-start gap-3 rounded-md border border-[#FDE68A] bg-[#FFFBEB] p-4">
        <Sparkles
          className="mt-0.5 h-5 w-5 shrink-0 text-[#D97706]"
          aria-hidden="true"
        />
        <div>
          <div className="text-xs font-semibold uppercase tracking-wide text-[#D97706]">
            Micro-hábito para tu próxima atención
          </div>
          <p className="mt-1 text-sm font-medium text-[#0F172A]">
            {evaluation.feedback.microHabit}
          </p>
        </div>
      </div>
    </section>
  );
}
