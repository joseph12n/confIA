"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Info,
  Keyboard,
  Mic,
  X,
} from "lucide-react";
import { ParticleOrb } from "@/components/interview/ParticleOrb";
import { Badge, Button, IconButton, controlClasses } from "@/components/ui";
import { markOnboardingSeen } from "@/lib/onboarding";

interface SpeechRecognitionResultLike {
  0: { transcript: string };
}
interface SpeechRecognitionEventLike {
  results: ArrayLike<SpeechRecognitionResultLike>;
}
interface SpeechRecognitionInstance {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}
type SpeechRecognitionConstructor = new () => SpeechRecognitionInstance;

const FOCUSABLE_SELECTOR =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

const STEPS = ["Cómo funciona", "Voz o teclado"] as const;

type MicStatus = "idle" | "testing" | "ok" | "error" | "unsupported";

export interface OnboardingIntroProps {
  open: boolean;
  entityName?: string | null;
  onClose: () => void;
}

export function OnboardingIntro({
  open,
  entityName,
  onClose,
}: OnboardingIntroProps) {
  const [step, setStep] = useState(0);
  const [micStatus, setMicStatus] = useState<MicStatus>("idle");
  const [micTranscript, setMicTranscript] = useState("");
  const [typedTest, setTypedTest] = useState("");
  const dialogRef = useRef<HTMLDivElement>(null);
  const previouslyFocusedRef = useRef<HTMLElement | null>(null);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const micTimerRef = useRef<number | null>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  const keyboardReady = typedTest.trim().length >= 10;
  const currentStep = STEPS[step];

  const finish = useCallback(() => {
    markOnboardingSeen();
    onCloseRef.current();
  }, []);

  useEffect(() => {
    if (!open) return;
    setStep(0);
    setMicStatus("idle");
    setMicTranscript("");
    setTypedTest("");
    previouslyFocusedRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    dialogRef.current?.focus();
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        finish();
        return;
      }
      if (event.key !== "Tab" || !dialogRef.current) return;
      const focusables = Array.from(
        dialogRef.current.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)
      );
      if (focusables.length === 0) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      const active = document.activeElement;
      if (event.shiftKey && (active === first || !dialogRef.current.contains(active))) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && (active === last || !dialogRef.current.contains(active))) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKeyDown);

    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = previousOverflow;
      const previous = previouslyFocusedRef.current;
      previouslyFocusedRef.current = null;
      previous?.focus();
    };
  }, [open, finish]);

  useEffect(
    () => () => {
      recognitionRef.current?.stop();
      recognitionRef.current = null;
      if (micTimerRef.current !== null) window.clearTimeout(micTimerRef.current);
    },
    []
  );

  function startMicTest() {
    const globalWindow = window as unknown as {
      SpeechRecognition?: SpeechRecognitionConstructor;
      webkitSpeechRecognition?: SpeechRecognitionConstructor;
    };
    const Constructor =
      globalWindow.SpeechRecognition ?? globalWindow.webkitSpeechRecognition;
    if (!Constructor) {
      setMicStatus("unsupported");
      return;
    }

    recognitionRef.current?.stop();
    const recognition = new Constructor();
    recognition.lang = "es-CO";
    recognition.interimResults = false;
    recognition.continuous = false;
    let settled = false;
    recognitionRef.current = recognition;
    setMicStatus("testing");
    setMicTranscript("");

    recognition.onresult = (event) => {
      settled = true;
      const transcript = event.results[0]?.[0]?.transcript ?? "";
      setMicTranscript(transcript);
      setMicStatus("ok");
    };
    recognition.onerror = () => {
      settled = true;
      setMicStatus("error");
    };
    recognition.onend = () => {
      if (!settled) setMicStatus((current) => (current === "testing" ? "error" : current));
      recognitionRef.current = null;
    };

    recognition.start();
    if (micTimerRef.current !== null) window.clearTimeout(micTimerRef.current);
    micTimerRef.current = window.setTimeout(() => {
      if (!settled) {
        recognition.stop();
        setMicStatus("error");
      }
    }, 9000);
  }

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center bg-ink/45 p-0 backdrop-blur-[2px] sm:items-center sm:p-6">
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="onboarding-title"
        aria-describedby="onboarding-description"
        tabIndex={-1}
        className="flex max-h-[92dvh] w-full max-w-2xl flex-col overflow-hidden rounded-t-xl bg-surface shadow-pop outline-none sm:rounded-xl"
      >
        <div className="niebla-roja flex items-start justify-between gap-4 border-b border-line px-6 py-5">
          <div className="flex items-center gap-4">
            <ParticleOrb
              state={micStatus === "testing" ? "listening" : "idle"}
              size={64}
              className="shrink-0"
            />
            <div>
              <h2
                id="onboarding-title"
                className="font-display text-2xl font-black tracking-tight text-ink"
              >
                Antes de tu primera práctica
              </h2>
              <p id="onboarding-description" className="mt-1 text-sm text-muted">
                {STEPS.length} pasos · 1 minuto · puedes repetirla desde “¿Cómo funciona?”
              </p>
            </div>
          </div>
          <IconButton
            label="Saltar la sesión introductoria"
            icon={<X className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />}
            onClick={finish}
            variant="surface"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2 border-b border-line bg-surface-muted px-6 py-3">
          {STEPS.map((label, index) => (
            <span
              key={label}
              className={
                index === step
                  ? "rounded-full bg-primary px-3.5 py-1 text-xs font-semibold text-on-color"
                  : index < step
                    ? "rounded-full bg-positive-bg px-3.5 py-1 text-xs font-semibold text-positive"
                    : "rounded-full bg-surface px-3.5 py-1 text-xs font-medium text-muted border border-line"
              }
            >
              {index + 1}. {label}
            </span>
          ))}
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5">
          <p className="sr-only" aria-live="polite">
            Paso {step + 1} de {STEPS.length}: {currentStep}
          </p>

          {step === 0 && (
            <div className="flex flex-col gap-4">
              <ul className="flex flex-col gap-3 text-sm leading-relaxed text-ink">
                <li className="flex gap-3">
                  <CheckCircle2
                    className="mt-0.5 h-4 w-4 shrink-0 text-positive"
                    strokeWidth={1.5}
                    aria-hidden="true"
                  />
                  <span>
                    Conversarás con un <strong>ciudadano bogotano simulado</strong> en 3–4
                    turnos, por voz (<em>es-CO</em>) o teclado. Es práctica, no una
                    evaluación laboral.
                  </span>
                </li>
                <li className="flex gap-3">
                  <CheckCircle2
                    className="mt-0.5 h-4 w-4 shrink-0 text-positive"
                    strokeWidth={1.5}
                    aria-hidden="true"
                  />
                  <span>
                    Al final recibes un reporte de <strong>4 competencias</strong> y un
                    micro-hábito (la evaluación es independiente del chat). No uses
                    datos personales reales: usa un alias institucional sin datos
                    personales (Ley 1581) y nada de tu conversación se publica en{" "}
                    <code>/impacto</code>.
                  </span>
                </li>
              </ul>
              <div className="flex items-start gap-2.5 rounded-sm bg-interactive-soft p-3.5 text-xs leading-relaxed text-ink">
                <Info
                  className="mt-0.5 h-4 w-4 shrink-0 text-interactive"
                  strokeWidth={1.5}
                  aria-hidden="true"
                />
                <span>
                  Entidad activa: <strong>{entityName ?? "Atención ciudadana"}</strong>.
                </span>
              </div>
            </div>
          )}

          {step === 1 && (
            <div className="flex flex-col gap-4">
              <p className="text-sm leading-relaxed text-muted">
                Elige y prueba tu canal. Siempre puedes practicar solo con teclado.
              </p>
              <div className="rounded-md border border-line p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="flex items-center gap-2 text-sm font-semibold text-ink">
                    <Mic
                      className="h-4 w-4 text-primary"
                      strokeWidth={1.5}
                      aria-hidden="true"
                    />
                    Voz en español (es-CO)
                  </p>
                  <Badge tone={micStatus === "ok" ? "positive" : "neutral"}>
                    {micStatus === "ok"
                      ? "Micrófono listo"
                      : micStatus === "unsupported"
                        ? "No disponible"
                        : "Opcional"}
                  </Badge>
                </div>
                <p className="mt-2 text-xs leading-relaxed text-muted">
                  Di: “Buenos días, ¿en qué puedo ayudarle?”. Si el navegador no permite
                  el micrófono, usa el teclado sin problema.
                </p>
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={startMicTest}
                    disabled={micStatus === "testing"}
                  >
                    {micStatus === "testing" ? "Escuchando…" : "Probar micrófono"}
                  </Button>
                  {micStatus === "ok" && (
                    <span className="text-xs font-medium text-positive">
                      Te escuché: “{micTranscript}”
                    </span>
                  )}
                  {micStatus === "error" && (
                    <span className="flex items-center gap-1 text-xs font-medium text-critical">
                      <AlertTriangle className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                      No pudimos escucharte. Revisa el permiso o continúa con teclado.
                    </span>
                  )}
                  {micStatus === "unsupported" && (
                    <span className="text-xs font-medium text-warning">
                      Este navegador no soporta dictado; usa el teclado.
                    </span>
                  )}
                </div>
              </div>

              <div className="rounded-md border border-line p-4">
                <p className="flex items-center gap-2 text-sm font-semibold text-ink">
                  <Keyboard
                    className="h-4 w-4 text-interactive"
                    strokeWidth={1.5}
                    aria-hidden="true"
                  />
                  Teclado
                </p>
                <label htmlFor="onboarding-keyboard-test" className="mt-2 block text-xs text-muted">
                  Escribe una frase de prueba (mínimo 10 caracteres):
                </label>
                <input
                  id="onboarding-keyboard-test"
                  type="text"
                  value={typedTest}
                  onChange={(event) => setTypedTest(event.target.value)}
                  placeholder="Buenos días, ¿en qué puedo ayudarle?"
                  className={`mt-2 ${controlClasses}`}
                />
                <p className="mt-2 text-xs font-medium text-positive">
                  {keyboardReady ? "Teclado listo para practicar." : ""}
                </p>
              </div>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line px-6 py-4">
          <button
            type="button"
            className="min-h-11 rounded-full px-3 text-xs font-semibold text-muted underline underline-offset-4 transition-colors hover:text-ink"
            onClick={finish}
          >
            Saltar intro
          </button>
          <div className="flex flex-wrap items-center gap-2">
            {step > 0 && (
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => setStep((current) => current - 1)}
                leadingIcon={<ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />}
              >
                Atrás
              </Button>
            )}
            <Button
              type="button"
              variant="primary"
              size="sm"
              onClick={() => {
                if (step === STEPS.length - 1) finish();
                else setStep((current) => current + 1);
              }}
              trailingIcon={
                step === STEPS.length - 1 ? undefined : (
                  <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                )
              }
            >
              {step === STEPS.length - 1 ? "Empezar a practicar" : "Siguiente"}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
