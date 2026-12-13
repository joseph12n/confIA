"use client";

import { RefreshCw, Video, VideoOff } from "lucide-react";
import {
  ParticleOrb,
  type OrbFeedbackTone,
  type OrbState,
} from "@/components/interview/ParticleOrb";
import type { UseLiveCameraResult } from "@/components/interview/useLiveCamera";
import { Badge, Button, IconButton, type BadgeTone } from "@/components/ui";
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

export interface PresencePanelBaseProps {
  readonly orbState: OrbState;
  readonly feedbackTone?: OrbFeedbackTone;
  readonly feedbackCue?: string | null;
  readonly handsFreeActive: boolean;
  readonly isListening: boolean;
  readonly micLevel: number;
  readonly statusText: string;
  readonly compact?: boolean;
}

interface BoothPresenceDockProps extends PresencePanelBaseProps {
  readonly isDesktop: boolean;
  readonly camera: UseLiveCameraResult;
  readonly levelLabel?: string | null;
  readonly tensionLabel?: string;
  readonly tensionTone?: BadgeTone;
  readonly emotionalLoadAlert?: { label: string; tone: BadgeTone } | null;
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
            centered ? "text-center" : "line-clamp-2 sm:truncate"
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

function resolveDisplayStatus(
  statusText: string,
  feedbackTone: OrbFeedbackTone,
  feedbackCue: string | null,
  isListening: boolean
): string {
  return feedbackCue && feedbackTone !== "neutral" && !isListening
    ? feedbackCue
    : statusText;
}

/**
 * Tarjeta lateral izquierda para escritorio (>= lg): muestra el orbe grande (164px)
 * con el semáforo de asertividad en tiempo real y el nivel del micrófono.
 */
export function DesktopOrbPanel({
  orbState,
  feedbackTone = "neutral",
  feedbackCue = null,
  handsFreeActive,
  isListening,
  micLevel,
  statusText,
  compact = false,
}: PresencePanelBaseProps) {
  const displayStatus = resolveDisplayStatus(
    statusText,
    feedbackTone,
    feedbackCue,
    isListening
  );

  return (
    <aside
      aria-label="Indicador de voz y asertividad"
      className={cn(
        "glass-surface hidden min-h-0 shrink-0 flex-col items-center justify-between gap-4 overflow-y-auto rounded-2xl shadow-raised lg:flex",
        compact ? "w-48 p-4 xl:w-56" : "w-64 p-5 xl:w-72"
      )}
    >
      <div className="flex w-full items-center justify-between gap-2">
        <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-interactive">
          Pulso en vivo
        </p>
        <FeedbackTonePill tone={feedbackTone} cue={feedbackCue} />
      </div>

      <div className="flex flex-1 flex-col items-center justify-center gap-4">
        <ParticleOrb
          state={orbState}
          feedbackTone={feedbackTone}
          size={compact ? 128 : 164}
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

      <div className="w-full rounded-sm border border-line bg-surface/75 px-3 py-2 text-[11px] leading-snug text-muted">
        <span className="font-semibold text-ink">Semáforo:</span>{" "}
        verde asertiva · amarillo parcial · rojo fricción.
      </div>
    </aside>
  );
}

/**
 * Tarjeta lateral derecha para escritorio (>= lg): vista de cámara grande y lectura
 * en vivo de postura/gesticulación (Ley 1581: sin grabación).
 */
export function DesktopCameraPanel({
  camera,
  compact = false,
}: Readonly<{ camera: UseLiveCameraResult; compact?: boolean }>) {
  const gestureTitle = camera.isAnalyzingGesture
    ? "Leyendo postura…"
    : camera.lastGesture?.expressionLabel ?? "Observando postura y mirada";

  return (
    <aside
      aria-label="Cámara en vivo y presencia no verbal"
      className={cn(
        "glass-surface hidden min-h-0 shrink-0 flex-col justify-between gap-3 overflow-y-auto rounded-2xl shadow-raised lg:flex",
        compact ? "w-56 p-3.5 xl:w-64" : "w-72 p-4 xl:w-80"
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-interactive">
          Cámara en vivo
        </p>
        {camera.isCameraOn ? (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-positive-bg px-2.5 py-0.5 text-[11px] font-semibold text-positive">
            <span className="voice-pulse-dot h-2 w-2 rounded-full bg-positive" />
            Sin grabación
          </span>
        ) : (
          <span className="rounded-full bg-surface-muted px-2.5 py-0.5 text-[11px] font-medium text-muted">
            Opcional
          </span>
        )}
      </div>

      {camera.isCameraOn ? (
        <div className="flex min-h-0 flex-1 flex-col justify-between gap-2.5">
          <div className="flex min-h-0 flex-col gap-2.5">
            <video
              ref={camera.setVideoRef}
              muted
              playsInline
              autoPlay
              className="aspect-video max-h-[180px] w-full -scale-x-100 rounded-md bg-ink object-cover shadow-card 2xl:aspect-[4/3] 2xl:max-h-[210px]"
            />
            <div className="rounded-sm bg-surface/80 p-2.5">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-bold text-ink">{gestureTitle}</p>
                <span className="tabular-nums text-[11px] text-muted">
                  {camera.samplesCount} lecturas
                </span>
              </div>
              {camera.lastGesture?.observation ? (
                <p className="mt-1 line-clamp-3 text-xs leading-relaxed text-muted">
                  {camera.lastGesture.observation}
                </p>
              ) : (
                <p className="mt-1 line-clamp-3 text-xs leading-relaxed text-muted">
                  Mantén contacto visual frontal mientras atiendes al ciudadano.
                </p>
              )}
            </div>
          </div>

          <div className="flex shrink-0 flex-col gap-1.5 pb-0.5">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              fullWidth
              disabled={camera.isAnalyzingGesture}
              onClick={() => void camera.analyzeCurrentMoment()}
              leadingIcon={
                <RefreshCw
                  className={cn(
                    "h-3.5 w-3.5",
                    camera.isAnalyzingGesture ? "animate-spin" : ""
                  )}
                  strokeWidth={1.5}
                  aria-hidden="true"
                />
              }
            >
              Leer gesto ahora
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              fullWidth
              onClick={camera.stopCamera}
              leadingIcon={
                <VideoOff className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
              }
            >
              Desactivar cámara
            </Button>
          </div>
        </div>
      ) : (
        <div className="flex flex-1 flex-col items-center justify-center gap-4 text-center">
          <span className="flex h-16 w-16 items-center justify-center rounded-full bg-primary-soft text-primary">
            <Video className="h-7 w-7" strokeWidth={1.5} aria-hidden="true" />
          </span>
          <div className="space-y-1.5">
            <p className="text-sm font-semibold text-ink">
              Evalúa tu presencia en ventanilla
            </p>
            <p className="text-xs leading-relaxed text-muted">
              Analiza postura, mirada y calma en directo sin grabar ni almacenar video (Ley 1581).
            </p>
          </div>
          <Button
            type="button"
            variant="secondary"
            size="md"
            fullWidth
            disabled={!camera.cameraSupported}
            onClick={() => void camera.toggleCamera()}
            leadingIcon={
              <Video className="h-4 w-4 text-primary" strokeWidth={1.5} aria-hidden="true" />
            }
          >
            Activar cámara
          </Button>
        </div>
      )}
    </aside>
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
        className="h-14 w-20 shrink-0 -scale-x-100 rounded-lg bg-ink object-cover"
      />
      <div className="hidden max-w-[140px] sm:block">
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
              className={cn(
                "h-4 w-4",
                camera.isAnalyzingGesture ? "animate-spin" : ""
              )}
              strokeWidth={1.5}
              aria-hidden="true"
            />
          }
        />
      </span>
      <span className="hidden sm:inline-flex">
        <Button
          type="button"
          variant="secondary"
          size="sm"
          disabled={camera.isAnalyzingGesture}
          onClick={() => void camera.analyzeCurrentMoment()}
          leadingIcon={
            <RefreshCw
              className={cn(
                "h-3.5 w-3.5",
                camera.isAnalyzingGesture ? "animate-spin" : ""
              )}
              strokeWidth={1.5}
              aria-hidden="true"
            />
          }
        >
          Leer gesto
        </Button>
      </span>
    </div>
  );
}

/**
 * Barra superior compacta fija para móvil/tablet (< lg). En escritorio se renderizan
 * las tarjetas laterales grandes (`DesktopOrbPanel` y `DesktopCameraPanel`).
 */
export function BoothPresenceDock({
  orbState,
  feedbackTone = "neutral",
  feedbackCue = null,
  isDesktop,
  handsFreeActive,
  isListening,
  micLevel,
  statusText,
  camera,
  levelLabel,
  tensionLabel,
  tensionTone = "warning",
  emotionalLoadAlert,
}: BoothPresenceDockProps) {
  const displayStatus = resolveDisplayStatus(
    statusText,
    feedbackTone,
    feedbackCue,
    isListening
  );

  return (
    <div className="glass-surface flex shrink-0 items-center justify-between gap-2.5 rounded-2xl px-3 py-2 shadow-card sm:gap-3 sm:px-4 lg:hidden">
      <div className="flex min-w-0 flex-1 items-center gap-2.5 sm:gap-3">
        <ParticleOrb
          state={orbState}
          feedbackTone={feedbackTone}
          size={44}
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

      {camera.isCameraOn && !isDesktop ? (
        <CompactCameraInline camera={camera} />
      ) : (
        <div className="flex shrink-0 flex-wrap items-center justify-end gap-1.5">
          {levelLabel ? (
            <span className="hidden sm:inline-flex">
              <Badge tone="interactive">{levelLabel}</Badge>
            </span>
          ) : null}
          {tensionLabel ? (
            <Badge tone={tensionTone}>Tensión: {tensionLabel}</Badge>
          ) : null}
          {emotionalLoadAlert ? (
            <Badge tone={emotionalLoadAlert.tone}>{emotionalLoadAlert.label}</Badge>
          ) : null}
        </div>
      )}
    </div>
  );
}
