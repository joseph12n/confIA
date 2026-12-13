"use client";

import { RefreshCw } from "lucide-react";
import {
  ParticleOrb,
  type OrbFeedbackTone,
  type OrbState,
} from "@/components/interview/ParticleOrb";
import type { UseLiveCameraResult } from "@/components/interview/useLiveCamera";
import { Button } from "@/components/ui";
import { cn } from "@/lib/cn";

const VOICE_BAR_HEIGHTS = [0.45, 0.75, 1, 0.85, 0.6, 0.95, 0.7, 0.5];

const FEEDBACK_BADGE: Record<
  Exclude<OrbFeedbackTone, "neutral">,
  { label: string; className: string; dotClass: string }
> = {
  assertive: {
    label: "Asertiva",
    className: "bg-positive-bg text-positive border border-positive-border",
    dotClass: "bg-positive",
  },
  partial: {
    label: "Parcial",
    className: "bg-warning-bg text-warning border border-warning-border",
    dotClass: "bg-accent-hover",
  },
  friction: {
    label: "Fricción",
    className: "bg-critical-bg text-critical border border-critical-border",
    dotClass: "bg-critical",
  },
};

interface BoothPresenceDockProps {
  readonly orbState: OrbState;
  readonly feedbackTone?: OrbFeedbackTone;
  readonly feedbackCue?: string | null;
  readonly isCompact: boolean;
  readonly isDesktop: boolean;
  readonly handsFreeActive: boolean;
  readonly isListening: boolean;
  readonly micLevel: number;
  readonly statusText: string;
  readonly camera: UseLiveCameraResult;
}

function VoiceMeterBars({ micLevel }: Readonly<{ micLevel: number }>) {
  return (
    <div aria-hidden="true" className="flex h-4 items-center gap-1">
      {VOICE_BAR_HEIGHTS.map((factor, index) => (
        <span
          key={`bar-${index}`}
          className="w-1 rounded-full bg-primary transition-transform duration-75"
          style={{
            height: "16px",
            transform: `scaleY(${Math.max(
              0.22,
              Math.min(1, micLevel * factor * 1.4 + 0.18)
            )})`,
          }}
        />
      ))}
    </div>
  );
}

function VoiceActivityBadge({
  isListening,
  handsFreeActive,
}: Readonly<{ isListening: boolean; handsFreeActive: boolean }>) {
  if (isListening) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-primary-soft px-2.5 py-0.5 text-[11px] font-semibold text-primary-hover">
        <span className="voice-pulse-dot h-2 w-2 rounded-full bg-primary" />
        Micrófono activo
      </span>
    );
  }
  if (handsFreeActive) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-positive-bg px-2.5 py-0.5 text-[11px] font-semibold text-positive">
        <span className="voice-pulse-dot h-2 w-2 rounded-full bg-positive" />
        Conversación continua
      </span>
    );
  }
  return null;
}

function FeedbackTonePill({
  tone,
  cue,
}: Readonly<{ tone: OrbFeedbackTone; cue?: string | null }>) {
  if (tone === "neutral") return null;
  const meta = FEEDBACK_BADGE[tone];
  return (
    <span
      title={cue ?? undefined}
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold",
        meta.className
      )}
    >
      <span aria-hidden="true" className={cn("h-2 w-2 rounded-full", meta.dotClass)} />
      {meta.label}
    </span>
  );
}

export function BoothPresenceDock({
  orbState,
  feedbackTone = "neutral",
  feedbackCue = null,
  isCompact,
  isDesktop,
  handsFreeActive,
  isListening,
  micLevel,
  statusText,
  camera,
}: BoothPresenceDockProps) {
  const displayStatus = feedbackCue && feedbackTone !== "neutral" && !isListening
    ? feedbackCue
    : statusText;

  if (isCompact) {
    return (
      <div className="glass-surface flex shrink-0 flex-wrap items-center justify-between gap-3 rounded-xl px-3.5 py-2 shadow-card">
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <ParticleOrb
            state={orbState}
            feedbackTone={feedbackTone}
            size={52}
            className="shrink-0"
          />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <VoiceActivityBadge
                isListening={isListening}
                handsFreeActive={handsFreeActive}
              />
              <FeedbackTonePill tone={feedbackTone} cue={feedbackCue} />
              <p
                aria-live="polite"
                className="truncate text-xs font-medium text-muted"
              >
                {displayStatus}
              </p>
            </div>
            {isListening ? (
              <div className="mt-1">
                <VoiceMeterBars micLevel={micLevel} />
              </div>
            ) : null}
          </div>
        </div>

        {camera.isCameraOn ? (
          <div className="flex items-center gap-2.5">
            <video
              ref={camera.setVideoRef}
              muted
              playsInline
              autoPlay
              className="h-12 w-16 -scale-x-100 rounded-xs bg-ink object-cover"
            />
            <div className="hidden max-w-[160px] sm:block">
              <p className="truncate text-xs font-semibold text-ink">
                {camera.isAnalyzingGesture
                  ? "Leyendo postura…"
                  : camera.lastGesture?.expressionLabel ?? "En vivo · sin grabar"}
              </p>
              {camera.lastGesture?.observation ? (
                <p className="truncate text-[11px] text-muted">
                  {camera.lastGesture.observation}
                </p>
              ) : null}
            </div>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              disabled={camera.isAnalyzingGesture}
              onClick={() => void camera.analyzeCurrentMoment()}
              leadingIcon={
                <RefreshCw className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
              }
            >
              Leer gesto
            </Button>
          </div>
        ) : null}
      </div>
    );
  }

  return (
    <div className="flex shrink-0 flex-wrap items-center justify-center gap-4 sm:gap-6">
      <div className="flex flex-col items-center gap-1">
        <ParticleOrb
          state={orbState}
          feedbackTone={feedbackTone}
          size={isDesktop ? 84 : 68}
        />
        <div className="flex flex-wrap items-center justify-center gap-2">
          <VoiceActivityBadge
            isListening={isListening}
            handsFreeActive={handsFreeActive}
          />
          <FeedbackTonePill tone={feedbackTone} cue={feedbackCue} />
          <p
            aria-live="polite"
            className="text-center text-xs font-medium text-muted"
          >
            {displayStatus}
          </p>
        </div>
        {isListening ? (
          <div className="mt-1">
            <VoiceMeterBars micLevel={micLevel} />
          </div>
        ) : null}
      </div>

      {camera.isCameraOn ? (
        <div className="glass-surface flex items-center gap-3 rounded-md p-2.5 shadow-card">
          <video
            ref={camera.setVideoRef}
            muted
            playsInline
            autoPlay
            className="h-20 w-28 -scale-x-100 rounded-xs bg-ink object-cover"
          />
          <div className="max-w-[210px]">
            <p className="text-[11px] font-bold uppercase tracking-[0.08em] text-positive">
              En vivo · sin grabación
            </p>
            <p className="mt-0.5 text-xs font-semibold text-ink">
              {camera.isAnalyzingGesture
                ? "Leyendo postura…"
                : camera.lastGesture?.expressionLabel ??
                  "Observando postura y mirada"}
            </p>
            {camera.lastGesture?.observation ? (
              <p className="mt-0.5 text-[11px] leading-snug text-muted">
                {camera.lastGesture.observation}
              </p>
            ) : null}
            <Button
              type="button"
              variant="secondary"
              size="sm"
              className="mt-1.5"
              disabled={camera.isAnalyzingGesture}
              onClick={() => void camera.analyzeCurrentMoment()}
              leadingIcon={
                <RefreshCw className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
              }
            >
              Leer gesto
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
