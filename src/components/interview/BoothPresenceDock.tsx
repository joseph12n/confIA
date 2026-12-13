"use client";

import { RefreshCw } from "lucide-react";
import {
  ParticleOrb,
  type OrbFeedbackTone,
  type OrbState,
} from "@/components/interview/ParticleOrb";
import type { UseLiveCameraResult } from "@/components/interview/useLiveCamera";
import { Button, IconButton } from "@/components/ui";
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

function resolveOrbSize(
  isDesktop: boolean,
  isCompact: boolean,
  isCameraOn: boolean
): number {
  if (!isDesktop) {
    return isCameraOn ? 42 : 52;
  }
  return isCompact ? 52 : 80;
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

function PresenceStatusBlock({
  isListening,
  handsFreeActive,
  feedbackTone,
  feedbackCue,
  displayStatus,
  micLevel,
  centered,
}: Readonly<{
  isListening: boolean;
  handsFreeActive: boolean;
  feedbackTone: OrbFeedbackTone;
  feedbackCue: string | null;
  displayStatus: string;
  micLevel: number;
  centered?: boolean;
}>) {
  return (
    <div className="min-w-0 flex-1">
      <div
        className={cn(
          "flex flex-wrap items-center gap-1.5 sm:gap-2",
          centered ? "justify-center" : ""
        )}
      >
        <VoiceActivityBadge
          isListening={isListening}
          handsFreeActive={handsFreeActive}
        />
        <FeedbackTonePill tone={feedbackTone} cue={feedbackCue} />
        <p
          aria-live="polite"
          className={cn(
            "text-xs font-medium text-muted",
            centered ? "text-center" : "truncate"
          )}
        >
          {displayStatus}
        </p>
      </div>
      {isListening ? (
        <div className={cn("mt-1", centered ? "flex justify-center" : "")}>
          <VoiceMeterBars micLevel={micLevel} />
        </div>
      ) : null}
    </div>
  );
}

function CompactCameraInline({
  camera,
}: Readonly<{ camera: UseLiveCameraResult }>) {
  const gestureLabel = camera.isAnalyzingGesture
    ? "Leyendo…"
    : camera.lastGesture?.expressionLabel ?? "En vivo";

  return (
    <div className="flex shrink-0 items-center gap-1.5 sm:gap-2.5">
      <video
        ref={camera.setVideoRef}
        muted
        playsInline
        autoPlay
        className="h-11 w-14 shrink-0 -scale-x-100 rounded-lg bg-ink object-cover sm:h-12 sm:w-16 sm:rounded-xs"
      />
      <div className="hidden max-w-[150px] md:block">
        <p className="truncate text-xs font-semibold text-ink">{gestureLabel}</p>
        {camera.lastGesture?.observation ? (
          <p className="truncate text-[11px] text-muted">
            {camera.lastGesture.observation}
          </p>
        ) : null}
      </div>
      <span className="sm:hidden">
        <IconButton
          label="Leer gesto"
          size="md"
          variant="surface"
          disabled={camera.isAnalyzingGesture}
          onClick={() => void camera.analyzeCurrentMoment()}
          icon={
            <RefreshCw
              className={cn("h-4 w-4", camera.isAnalyzingGesture ? "animate-spin" : "")}
              strokeWidth={1.5}
              aria-hidden="true"
            />
          }
        />
      </span>
      <Button
        type="button"
        variant="secondary"
        size="sm"
        className="hidden sm:inline-flex"
        disabled={camera.isAnalyzingGesture}
        onClick={() => void camera.analyzeCurrentMoment()}
        leadingIcon={
          <RefreshCw
            className={cn("h-3.5 w-3.5", camera.isAnalyzingGesture ? "animate-spin" : "")}
            strokeWidth={1.5}
            aria-hidden="true"
          />
        }
      >
        Leer gesto
      </Button>
    </div>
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
  const displayStatus =
    feedbackCue && feedbackTone !== "neutral" && !isListening
      ? feedbackCue
      : statusText;

  const useCompactLayout = isCompact || !isDesktop;
  const orbSize = resolveOrbSize(isDesktop, isCompact, camera.isCameraOn);

  if (useCompactLayout) {
    return (
      <div className="glass-surface flex shrink-0 items-center justify-between gap-2 rounded-xl px-2.5 py-1.5 shadow-card sm:gap-3 sm:px-3.5 sm:py-2">
        <div className="flex min-w-0 flex-1 items-center gap-2 sm:gap-3">
          <ParticleOrb
            state={orbState}
            feedbackTone={feedbackTone}
            size={orbSize}
            className="shrink-0"
          />
          <PresenceStatusBlock
            isListening={isListening}
            handsFreeActive={handsFreeActive}
            feedbackTone={feedbackTone}
            feedbackCue={feedbackCue}
            displayStatus={displayStatus}
            micLevel={micLevel}
          />
        </div>

        {camera.isCameraOn ? <CompactCameraInline camera={camera} /> : null}
      </div>
    );
  }

  return (
    <div className="flex shrink-0 flex-wrap items-center justify-center gap-4 sm:gap-6">
      <div className="flex flex-col items-center gap-1">
        <ParticleOrb
          state={orbState}
          feedbackTone={feedbackTone}
          size={orbSize}
        />
        <PresenceStatusBlock
          isListening={isListening}
          handsFreeActive={handsFreeActive}
          feedbackTone={feedbackTone}
          feedbackCue={feedbackCue}
          displayStatus={displayStatus}
          micLevel={micLevel}
          centered
        />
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
