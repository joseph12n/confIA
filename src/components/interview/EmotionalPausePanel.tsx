"use client";

import { useEffect, useState } from "react";
import { HeartHandshake, PauseCircle, Play, Square, UserCheck, X } from "lucide-react";

interface EmotionalPausePanelProps {
  emotionLevel: "low" | "medium" | "high";
  onClose: () => void;
  onResumeCalm: () => void;
  onRequestHandoff: () => void;
}

const BREATH_PHASES = [
  { label: "Inhalar despacio", durationSec: 4 },
  { label: "Sostener el aire", durationSec: 4 },
  { label: "Exhalar con calma", durationSec: 4 },
] as const;

export function EmotionalPausePanel({
  emotionLevel,
  onClose,
  onResumeCalm,
  onRequestHandoff,
}: EmotionalPausePanelProps) {
  const [isBreathing, setIsBreathing] = useState<boolean>(false);
  const [phaseIndex, setPhaseIndex] = useState<number>(0);
  const [secondsLeft, setSecondsLeft] = useState<number>(BREATH_PHASES[0].durationSec);
  const [cyclesCompleted, setCyclesCompleted] = useState<number>(0);

  useEffect(() => {
    if (!isBreathing) return;

    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev > 1) return prev - 1;
        setPhaseIndex((currentPhase) => {
          const nextPhase = (currentPhase + 1) % BREATH_PHASES.length;
          if (nextPhase === 0) {
            setCyclesCompleted((c) => c + 1);
          }
          return nextPhase;
        });
        return 4;
      });
    }, 1000);

    return () => {
      window.clearInterval(timer);
    };
  }, [isBreathing]);

  function toggleBreathing() {
    if (isBreathing) {
      setIsBreathing(false);
      setPhaseIndex(0);
      setSecondsLeft(BREATH_PHASES[0].durationSec);
      return;
    }
    setPhaseIndex(0);
    setSecondsLeft(BREATH_PHASES[0].durationSec);
    setIsBreathing(true);
  }

  const currentPhase = BREATH_PHASES[phaseIndex];

  return (
    <div
      role="region"
      aria-label="Protocolo de pausa y regulación emocional"
      className="mx-5 mt-3 rounded-lg border border-[#FDE68A] bg-[#FFFBEB] p-4"
    >
      <div className="flex items-start justify-between gap-3 border-b border-[#FDE68A] pb-3">
        <div className="flex items-start gap-2.5">
          <PauseCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#D97706]" aria-hidden="true" />
          <div>
            <h2 className="text-sm font-bold text-[#0F172A]">
              Protocolo de Pausa y Regulación Emocional
            </h2>
            <p className="mt-0.5 text-xs text-[#475569]">
              {emotionLevel === "high"
                ? "Tensión alta detectada. Regula tu ritmo antes de responder o activa un relevo respetuoso."
                : "Espacio breve de autocuidado (Manual v3): respira 4-4-4 y decide si retomas o solicitas relevo."}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Cerrar panel de pausa emocional"
          className="rounded-md border border-[#FDE68A] bg-white p-1 text-[#475569] hover:text-[#0F172A]"
        >
          <X className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>

      {/* Respiración guiada 4-4-4 */}
      <div className="mt-3 flex flex-col gap-3 border-b border-[#FDE68A] pb-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="text-xs font-semibold text-[#0F172A]">
            Respiración guiada 4-4-4
          </div>
          <div className="mt-1 flex items-center gap-2 text-xs text-[#475569]">
            <span className="font-semibold text-[#1E3A8A]">
              {isBreathing ? currentPhase.label : "Listo para iniciar"}
            </span>
            <span className="tabular-nums rounded border border-[#E2E8F0] bg-white px-2 py-0.5 font-bold text-[#0F172A]">
              {secondsLeft}s
            </span>
            {cyclesCompleted > 0 && (
              <span className="tabular-nums text-[11px] text-[#059669]">
                Ciclos: {cyclesCompleted}
              </span>
            )}
          </div>
        </div>

        <button
          type="button"
          onClick={toggleBreathing}
          className="inline-flex items-center justify-center gap-1.5 rounded-md border border-[#E2E8F0] bg-white px-3 py-1.5 text-xs font-semibold text-[#0F172A] hover:bg-[#F8FAFC]"
        >
          {isBreathing ? (
            <>
              <Square className="h-3.5 w-3.5 text-[#DC2626]" aria-hidden="true" />
              Detener guía
            </>
          ) : (
            <>
              <Play className="h-3.5 w-3.5 text-[#1E3A8A]" aria-hidden="true" />
              Iniciar 4-4-4
            </>
          )}
        </button>
      </div>

      {/* Reencuadre breve según Manual v3 */}
      <ul className="mt-3 space-y-1 text-xs text-[#0F172A]">
        <li>1. La molestia del ciudadano es con la demora del trámite, no es personal.</li>
        <li>2. Baja el volumen de voz, mantén postura abierta y explica un solo paso a la vez.</li>
        <li>3. Si necesitas relevo, pide apoyo al supervisor sin culpar al ciudadano ni a otra área.</li>
      </ul>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={onResumeCalm}
          className="inline-flex items-center gap-1.5 rounded-md bg-[#1E3A8A] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#1E40AF]"
        >
          <HeartHandshake className="h-3.5 w-3.5" aria-hidden="true" />
          Retomar atención con calma
        </button>
        <button
          type="button"
          onClick={onRequestHandoff}
          className="inline-flex items-center gap-1.5 rounded-md border border-[#D97706] bg-white px-3.5 py-2 text-xs font-semibold text-[#D97706] hover:bg-[#F8FAFC]"
        >
          <UserCheck className="h-3.5 w-3.5" aria-hidden="true" />
          Solicitar relevo respetuoso
        </button>
      </div>
    </div>
  );
}
