"use client";

import { useEffect, useState } from "react";
import {
  Cross1Icon,
  HeartIcon,
  PauseIcon,
  PersonIcon,
  PlayIcon,
  StopIcon,
} from "@radix-ui/react-icons";
import { Button, Card, IconButton } from "@/components/ui";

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

    return () => window.clearInterval(timer);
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
    <Card
      role="region"
      aria-label="Protocolo de pausa y regulación emocional"
      className="mx-4 mt-4 border-warning-border bg-warning-bg sm:mx-6"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-2.5">
          <PauseIcon
            className="mt-0.5 h-4 w-4 shrink-0 text-warning"
            aria-hidden="true"
          />
          <div>
            <h2 className="font-display text-base font-semibold text-ink">
              Protocolo de pausa y regulación emocional
            </h2>
            <p className="mt-1 text-sm leading-relaxed text-muted">
              {emotionLevel === "high"
                ? "Tensión alta detectada. Regula tu ritmo antes de responder o activa un relevo respetuoso."
                : "Espacio breve de autocuidado (Manual v3): respira 4-4-4 y decide si retomas o solicitas relevo."}
            </p>
          </div>
        </div>

        <IconButton
          label="Cerrar panel de pausa emocional"
          size="sm"
          onClick={onClose}
          icon={<Cross1Icon className="h-3.5 w-3.5" aria-hidden="true" />}
        />
      </div>

      <div className="mt-4 flex flex-col gap-3 rounded-sm bg-surface p-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-sm font-semibold text-ink">Respiración guiada 4-4-4</p>
          <div className="mt-1 flex flex-wrap items-center gap-2 text-sm text-muted">
            <span className="font-semibold text-interactive">
              {isBreathing ? currentPhase.label : "Listo para iniciar"}
            </span>
            <span className="tabular-nums rounded-full bg-canvas-subtle px-2.5 py-0.5 text-xs font-bold text-ink">
              {secondsLeft}s
            </span>
            {cyclesCompleted > 0 ? (
              <span className="tabular-nums text-xs text-positive">
                Ciclos: {cyclesCompleted}
              </span>
            ) : null}
          </div>
        </div>

        <Button
          variant="secondary"
          size="sm"
          onClick={toggleBreathing}
          leadingIcon={
            isBreathing ? (
              <StopIcon className="h-3.5 w-3.5 text-critical" aria-hidden="true" />
            ) : (
              <PlayIcon className="h-3.5 w-3.5" aria-hidden="true" />
            )
          }
        >
          {isBreathing ? "Detener guía" : "Iniciar 4-4-4"}
        </Button>
      </div>

      <ol className="mt-4 flex list-decimal flex-col gap-1.5 pl-5 text-sm leading-relaxed text-ink">
        <li>
          La molestia del ciudadano es con la demora del trámite, no es personal.
        </li>
        <li>
          Baja el volumen de voz, mantén postura abierta y explica un solo paso a
          la vez.
        </li>
        <li>
          Si necesitas relevo, pide apoyo al supervisor sin culpar al ciudadano ni
          a otra área.
        </li>
      </ol>

      <div className="mt-5 flex flex-wrap items-center gap-2">
        <Button
          variant="interactive"
          size="sm"
          onClick={onResumeCalm}
          leadingIcon={<HeartIcon className="h-3.5 w-3.5" aria-hidden="true" />}
        >
          Retomar atención con calma
        </Button>
        <Button
          variant="secondary"
          size="sm"
          onClick={onRequestHandoff}
          leadingIcon={<PersonIcon className="h-3.5 w-3.5" aria-hidden="true" />}
        >
          Solicitar relevo respetuoso
        </Button>
      </div>
    </Card>
  );
}
