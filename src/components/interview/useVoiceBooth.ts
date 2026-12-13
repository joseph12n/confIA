"use client";

import { useCallback, useEffect, useRef, useState } from "react";

interface SpeechRecognitionResultLike {
  isFinal?: boolean;
  0: { transcript: string };
}

interface SpeechRecognitionEventLike {
  resultIndex?: number;
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionErrorLike {
  error?: string;
}

interface SpeechRecognitionInstance {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

type SpeechRecognitionConstructor = new () => SpeechRecognitionInstance;

export interface UseVoiceBoothOptions {
  ttsEnabled: boolean;
  autoStopOnSilence?: boolean;
  onInterimText?: (text: string) => void;
  onTranscriptReady: (text: string) => void;
  onSilenceNoSpeech?: () => void;
}

export interface SpeakCitizenOptions {
  readonly citizenPersona?: string;
  readonly emotionLevel?: "low" | "medium" | "high";
}

export interface UseVoiceBoothResult {
  voiceSupported: boolean;
  speechRecognitionSupported: boolean;
  isListening: boolean;
  isTranscribing: boolean;
  isSpeaking: boolean;
  micLevel: number;
  voiceStatusMessage: string | null;
  voiceError: string | null;
  setVoiceStatusMessage: (msg: string | null) => void;
  clearVoiceError: () => void;
  startListening: () => Promise<void>;
  stopListening: () => void;
  cancelListening: () => void;
  speakText: (
    text: string,
    onDone?: () => void,
    options?: SpeakCitizenOptions
  ) => void;
  cancelSpeech: () => void;
}

const VAD_ACTIVE_LEVEL = 0.14;
const VAD_QUIET_LEVEL = 0.08;
const VAD_SUSTAIN_MS = 250;
const VAD_SILENCE_STOP_MS = 1600;
const VAD_MAX_TURN_MS = 25_000;

function getSpeechConstructor(): SpeechRecognitionConstructor | null {
  if (typeof window === "undefined") return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionConstructor;
    webkitSpeechRecognition?: SpeechRecognitionConstructor;
  };
  return win.SpeechRecognition ?? win.webkitSpeechRecognition ?? null;
}

function pickSupportedRecorderMime(): string | undefined {
  if (typeof MediaRecorder === "undefined") return undefined;
  const candidates = [
    "audio/webm;codecs=opus",
    "audio/webm",
    "audio/ogg;codecs=opus",
    "audio/mp4",
  ];
  return candidates.find((type) => MediaRecorder.isTypeSupported(type));
}

async function blobToBase64(blob: Blob): Promise<string> {
  const buffer = await blob.arrayBuffer();
  const bytes = new Uint8Array(buffer);
  let binary = "";
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

function describeMicAccessError(err: unknown): string {
  const name = err instanceof DOMException ? err.name : "";
  if (name === "NotAllowedError" || name === "PermissionDeniedError") {
    return "Permiso de micrófono denegado. Habilítalo en tu navegador o escribe tu respuesta.";
  }
  if (name === "NotFoundError" || name === "DevicesNotFoundError") {
    return "No encontramos un micrófono conectado. Puedes responder por teclado.";
  }
  return "No pudimos abrir el micrófono. Puedes escribir tu respuesta.";
}

export function useVoiceBooth({
  ttsEnabled,
  autoStopOnSilence = true,
  onInterimText,
  onTranscriptReady,
  onSilenceNoSpeech,
}: UseVoiceBoothOptions): UseVoiceBoothResult {
  const [voiceSupported, setVoiceSupported] = useState(false);
  const [speechRecognitionSupported, setSpeechRecognitionSupported] =
    useState(false);
  const [isListening, setIsListening] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [micLevel, setMicLevel] = useState(0);
  const [voiceStatusMessage, setVoiceStatusMessage] = useState<string | null>(
    null
  );
  const [voiceError, setVoiceError] = useState<string | null>(null);

  const voicesRef = useRef<SpeechSynthesisVoice[]>([]);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const meterFrameRef = useRef<number | null>(null);
  const speechTextRef = useRef<string>("");
  const speechFailedRef = useRef<boolean>(false);
  const speechCanceledRef = useRef<boolean>(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioUrlRef = useRef<string | null>(null);
  const ttsAbortRef = useRef<AbortController | null>(null);
  const speechSessionIdRef = useRef<number>(0);
  const abortedRef = useRef<boolean>(false);
  const stoppingRef = useRef<boolean>(false);

  const hasSpeechRef = useRef<boolean>(false);
  const speechDetectedAtRef = useRef<number>(0);
  const lastVoiceActivityAtRef = useRef<number>(0);
  const listeningStartedAtRef = useRef<number>(0);
  const loudSinceRef = useRef<number | null>(null);

  const onInterimRef = useRef(onInterimText);
  const onReadyRef = useRef(onTranscriptReady);
  const onSilenceNoSpeechRef = useRef(onSilenceNoSpeech);
  const autoStopRef = useRef(autoStopOnSilence);
  const stopListeningRef = useRef<() => void>(() => {});

  onInterimRef.current = onInterimText;
  onReadyRef.current = onTranscriptReady;
  onSilenceNoSpeechRef.current = onSilenceNoSpeech;
  autoStopRef.current = autoStopOnSilence;

  const resetVadTracking = useCallback(() => {
    hasSpeechRef.current = false;
    speechDetectedAtRef.current = 0;
    lastVoiceActivityAtRef.current = 0;
    listeningStartedAtRef.current = 0;
    loudSinceRef.current = null;
    stoppingRef.current = false;
  }, []);

  const stopMeterAndStream = useCallback(() => {
    if (meterFrameRef.current !== null && typeof window !== "undefined") {
      window.cancelAnimationFrame(meterFrameRef.current);
      meterFrameRef.current = null;
    }
    setMicLevel(0);

    if (audioCtxRef.current) {
      void audioCtxRef.current.close().catch(() => undefined);
      audioCtxRef.current = null;
    }

    if (mediaStreamRef.current) {
      for (const track of mediaStreamRef.current.getTracks()) {
        track.stop();
      }
      mediaStreamRef.current = null;
    }
  }, []);

  const stopRecognitionOnly = useCallback(() => {
    const rec = recognitionRef.current;
    if (!rec) return;
    rec.onresult = null;
    rec.onerror = null;
    rec.onend = null;
    try {
      rec.stop();
    } catch {
      // Ya detenido
    }
    recognitionRef.current = null;
  }, []);

  const cleanupAudioElement = useCallback(() => {
    const currentAudio = audioRef.current;
    if (currentAudio) {
      currentAudio.onplay = null;
      currentAudio.onended = null;
      currentAudio.onerror = null;
      currentAudio.pause();
      currentAudio.removeAttribute("src");
      audioRef.current = null;
    }
    if (audioUrlRef.current) {
      URL.revokeObjectURL(audioUrlRef.current);
      audioUrlRef.current = null;
    }
  }, []);

  const cancelSpeech = useCallback(() => {
    speechSessionIdRef.current += 1;
    speechCanceledRef.current = true;
    ttsAbortRef.current?.abort();
    ttsAbortRef.current = null;
    cleanupAudioElement();
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setIsSpeaking(false);
    setVoiceStatusMessage((current) =>
      current === "Preparando voz del ciudadano…" ||
      current === "El ciudadano está hablando…"
        ? null
        : current
    );
  }, [cleanupAudioElement]);

  const transcribeClip = useCallback(async (blob: Blob): Promise<string> => {
    if (blob.size < 256) return "";
    const mimeType = (blob.type || "audio/webm").split(";")[0];
    const audioBase64 = await blobToBase64(blob);
    const res = await fetch("/api/voice/transcribe", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ audioBase64, mimeType }),
    });
    if (!res.ok) return "";
    const data = (await res.json()) as { transcript?: string };
    return (data.transcript ?? "").trim();
  }, []);

  const finalizeAudioSession = useCallback(
    async (recorderBlob: Blob | null) => {
      const detectedAnyVoice =
        hasSpeechRef.current || speechTextRef.current.trim().length > 0;

      stopRecognitionOnly();
      stopMeterAndStream();
      resetVadTracking();
      setIsListening(false);

      if (abortedRef.current) {
        abortedRef.current = false;
        setVoiceStatusMessage(null);
        return;
      }

      const nativeText = speechTextRef.current.trim();
      if (nativeText.length > 0 && !speechFailedRef.current) {
        setVoiceStatusMessage(null);
        onReadyRef.current(nativeText);
        return;
      }

      if (!recorderBlob || recorderBlob.size < 256 || !detectedAnyVoice) {
        setVoiceStatusMessage(null);
        onSilenceNoSpeechRef.current?.();
        setVoiceError(
          "No detectamos palabras claras. Habla cerca del micrófono o escribe tu respuesta."
        );
        return;
      }

      setIsTranscribing(true);
      setVoiceStatusMessage("Transcribiendo tu voz en español…");
      try {
        const transcribed = await transcribeClip(recorderBlob);
        if (transcribed.length > 0) {
          onInterimRef.current?.(transcribed);
          onReadyRef.current(transcribed);
        } else {
          onSilenceNoSpeechRef.current?.();
          setVoiceError(
            "No pudimos distinguir palabras claras. Puedes intentarlo de nuevo o escribir."
          );
        }
      } catch {
        setVoiceError(
          "No pudimos transcribir el audio. Escribe tu respuesta o intenta de nuevo."
        );
      } finally {
        setIsTranscribing(false);
        setVoiceStatusMessage(null);
      }
    },
    [resetVadTracking, stopMeterAndStream, stopRecognitionOnly, transcribeClip]
  );

  const stopListening = useCallback(() => {
    if (stoppingRef.current) return;
    stoppingRef.current = true;

    const recorder = recorderRef.current;
    if (recorder && recorder.state !== "inactive") {
      try {
        recorder.stop();
        return;
      } catch {
        // Si falla el stop del recorder, cerramos directo abajo
      }
    }
    void finalizeAudioSession(null);
  }, [finalizeAudioSession]);

  stopListeningRef.current = stopListening;

  const cancelListening = useCallback(() => {
    abortedRef.current = true;
    stopListening();
  }, [stopListening]);

  const startListening = useCallback(async () => {
    if (typeof window === "undefined" || isListening || isTranscribing) return;
    if (!navigator.mediaDevices?.getUserMedia && !getSpeechConstructor()) {
      setVoiceError("Este navegador no soporta captura de voz. Usa el teclado.");
      return;
    }

    cancelSpeech();
    setVoiceError(null);
    abortedRef.current = false;
    speechTextRef.current = "";
    speechFailedRef.current = false;
    chunksRef.current = [];
    resetVadTracking();
    listeningStartedAtRef.current = Date.now();

    let stream: MediaStream | null = null;
    try {
      if (navigator.mediaDevices?.getUserMedia) {
        stream = await navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
          },
        });
        mediaStreamRef.current = stream;

        const AudioCtx = window.AudioContext;
        if (AudioCtx) {
          const ctx = new AudioCtx();
          if (ctx.state === "suspended") {
            void ctx.resume().catch(() => undefined);
          }
          audioCtxRef.current = ctx;
          const source = ctx.createMediaStreamSource(stream);
          const analyser = ctx.createAnalyser();
          analyser.fftSize = 128;
          source.connect(analyser);
          const freqData = new Uint8Array(analyser.frequencyBinCount);

          const updateLevel = () => {
            analyser.getByteFrequencyData(freqData);
            let sum = 0;
            for (let i = 0; i < freqData.length; i += 1) sum += freqData[i];
            const avg = freqData.length > 0 ? sum / freqData.length : 0;
            const level = Math.min(1, avg / 96);
            setMicLevel(level);

            const now = Date.now();
            if (level >= VAD_ACTIVE_LEVEL) {
              if (loudSinceRef.current === null) {
                loudSinceRef.current = now;
              }
              if (now - loudSinceRef.current >= VAD_SUSTAIN_MS) {
                if (!hasSpeechRef.current) {
                  hasSpeechRef.current = true;
                  speechDetectedAtRef.current = now;
                }
                lastVoiceActivityAtRef.current = now;
              }
            } else {
              loudSinceRef.current = null;
            }

            if (autoStopRef.current && !stoppingRef.current) {
              if (
                hasSpeechRef.current &&
                level < VAD_QUIET_LEVEL &&
                now - lastVoiceActivityAtRef.current >= VAD_SILENCE_STOP_MS
              ) {
                stopListeningRef.current();
                return;
              }
              if (now - listeningStartedAtRef.current >= VAD_MAX_TURN_MS) {
                stopListeningRef.current();
                return;
              }
            }

            meterFrameRef.current = window.requestAnimationFrame(updateLevel);
          };
          meterFrameRef.current = window.requestAnimationFrame(updateLevel);
        }

        if (typeof MediaRecorder !== "undefined") {
          const mimeType = pickSupportedRecorderMime();
          const recorder = mimeType
            ? new MediaRecorder(stream, { mimeType })
            : new MediaRecorder(stream);
          recorderRef.current = recorder;
          recorder.ondataavailable = (ev) => {
            if (ev.data.size > 0) chunksRef.current.push(ev.data);
          };
          recorder.onstop = () => {
            const blob = new Blob(chunksRef.current, {
              type: recorder.mimeType || "audio/webm",
            });
            chunksRef.current = [];
            recorderRef.current = null;
            void finalizeAudioSession(blob);
          };
          recorder.start(250);
        }
      }
    } catch (err) {
      stopMeterAndStream();
      resetVadTracking();
      setVoiceError(describeMicAccessError(err));
      return;
    }

    const SpeechCtor = getSpeechConstructor();
    if (SpeechCtor) {
      try {
        const recognition = new SpeechCtor();
        recognition.lang = "es-CO";
        recognition.continuous = true;
        recognition.interimResults = true;

        recognition.onresult = (event) => {
          let combined = "";
          for (let i = 0; i < event.results.length; i += 1) {
            combined += `${event.results[i][0].transcript} `;
          }
          const clean = combined.replace(/\s+/g, " ").trim();
          if (clean.length > 0) {
            const now = Date.now();
            if (!hasSpeechRef.current) {
              hasSpeechRef.current = true;
              speechDetectedAtRef.current = now;
            }
            lastVoiceActivityAtRef.current = now;
            speechTextRef.current = clean;
            onInterimRef.current?.(clean);
          }
        };

        recognition.onerror = (event) => {
          if (event.error === "not-allowed") {
            speechFailedRef.current = true;
            setVoiceError(
              "Permiso de micrófono denegado. Habilítalo o usa el teclado."
            );
          } else if (event.error !== "no-speech" && event.error !== "aborted") {
            speechFailedRef.current = true;
          }
        };

        recognition.onend = () => {
          recognitionRef.current = null;
        };

        recognitionRef.current = recognition;
        recognition.start();
      } catch {
        speechFailedRef.current = true;
      }
    }

    setIsListening(true);
    setVoiceStatusMessage(
      autoStopRef.current
        ? "Te escucho… habla natural y se enviará al pausar"
        : "Te escucho… toca detener al terminar tu frase"
    );
  }, [
    cancelSpeech,
    finalizeAudioSession,
    isListening,
    isTranscribing,
    resetVadTracking,
    stopMeterAndStream,
  ]);

  const speakWithBrowserFallback = useCallback(
    (text: string, sessionId: number, onDone?: () => void) => {
      if (
        sessionId !== speechSessionIdRef.current ||
        speechCanceledRef.current ||
        typeof window === "undefined" ||
        !("speechSynthesis" in window)
      ) {
        setIsSpeaking(false);
        setVoiceStatusMessage(null);
        if (!speechCanceledRef.current && sessionId === speechSessionIdRef.current) {
          onDone?.();
        }
        return;
      }

      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = "es-CO";
      utterance.rate = 1.0;

      const esVoice =
        voicesRef.current.find((v) => v.lang.toLowerCase() === "es-co") ??
        voicesRef.current.find((v) => v.lang.toLowerCase().startsWith("es"));
      if (esVoice) utterance.voice = esVoice;

      utterance.onstart = () => {
        if (sessionId !== speechSessionIdRef.current) return;
        setIsSpeaking(true);
        setVoiceStatusMessage("El ciudadano está hablando…");
      };

      const finish = () => {
        if (sessionId !== speechSessionIdRef.current) return;
        setIsSpeaking(false);
        setVoiceStatusMessage(null);
        if (!speechCanceledRef.current) {
          onDone?.();
        }
      };

      utterance.onend = finish;
      utterance.onerror = finish;
      window.speechSynthesis.speak(utterance);
    },
    []
  );

  const playSynthesizedAudio = useCallback(
    async (
      blob: Blob,
      sessionId: number,
      onDone?: () => void
    ): Promise<boolean> => {
      if (
        sessionId !== speechSessionIdRef.current ||
        speechCanceledRef.current
      ) {
        return true;
      }

      cleanupAudioElement();
      const objectUrl = URL.createObjectURL(blob);
      audioUrlRef.current = objectUrl;
      const audio = new Audio(objectUrl);
      audioRef.current = audio;

      return new Promise<boolean>((resolve) => {
        let settled = false;
        const finish = (startedOk: boolean) => {
          if (settled) return;
          settled = true;
          cleanupAudioElement();
          if (sessionId === speechSessionIdRef.current) {
            setIsSpeaking(false);
            setVoiceStatusMessage(null);
            if (startedOk && !speechCanceledRef.current) {
              onDone?.();
            }
          }
          resolve(startedOk);
        };

        audio.onplay = () => {
          if (sessionId !== speechSessionIdRef.current) {
            audio.pause();
            return;
          }
          setIsSpeaking(true);
          setVoiceStatusMessage("El ciudadano está hablando…");
        };
        audio.onended = () => finish(true);
        audio.onerror = () => finish(false);

        audio.play().catch(() => {
          finish(false);
        });
      });
    },
    [cleanupAudioElement]
  );

  const speakText = useCallback(
    (text: string, onDone?: () => void, options?: SpeakCitizenOptions) => {
      if (!ttsEnabled || typeof window === "undefined" || !text.trim()) {
        onDone?.();
        return;
      }

      cancelSpeech();
      const sessionId = speechSessionIdRef.current;
      speechCanceledRef.current = false;
      setVoiceStatusMessage("Preparando voz del ciudadano…");

      const controller = new AbortController();
      ttsAbortRef.current = controller;

      void (async () => {
        try {
          const response = await fetch("/api/voice/tts", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            signal: controller.signal,
            body: JSON.stringify({
              text: text.slice(0, 600),
              citizenPersona: options?.citizenPersona,
              emotionLevel: options?.emotionLevel,
            }),
          });

          if (
            controller.signal.aborted ||
            sessionId !== speechSessionIdRef.current ||
            speechCanceledRef.current
          ) {
            return;
          }

          if (response.status === 200) {
            const audioBlob = await response.blob();
            if (audioBlob.size > 0) {
              const played = await playSynthesizedAudio(
                audioBlob,
                sessionId,
                onDone
              );
              if (played) return;
            }
          }
        } catch {
          if (controller.signal.aborted || speechCanceledRef.current) {
            return;
          }
        }

        speakWithBrowserFallback(text, sessionId, onDone);
      })();
    },
    [cancelSpeech, playSynthesizedAudio, speakWithBrowserFallback, ttsEnabled]
  );

  useEffect(() => {
    if (typeof window === "undefined") return;
    const hasSpeech = Boolean(getSpeechConstructor());
    const hasMic = Boolean(navigator.mediaDevices?.getUserMedia);
    setSpeechRecognitionSupported(hasSpeech);
    setVoiceSupported(hasSpeech || hasMic);

    if ("speechSynthesis" in window) {
      const loadVoices = () => {
        voicesRef.current = window.speechSynthesis.getVoices();
      };
      loadVoices();
      window.speechSynthesis.onvoiceschanged = loadVoices;
    }

    const onGlobalCancelSpeech = () => cancelSpeech();
    window.addEventListener("confia:cancel-speech", onGlobalCancelSpeech);

    return () => {
      window.removeEventListener("confia:cancel-speech", onGlobalCancelSpeech);
      abortedRef.current = true;
      stopRecognitionOnly();
      if (recorderRef.current && recorderRef.current.state !== "inactive") {
        try {
          recorderRef.current.stop();
        } catch {
          // Ignorar
        }
      }
      stopMeterAndStream();
      cancelSpeech();
    };
  }, [cancelSpeech, stopMeterAndStream, stopRecognitionOnly]);

  return {
    voiceSupported,
    speechRecognitionSupported,
    isListening,
    isTranscribing,
    isSpeaking,
    micLevel,
    voiceStatusMessage,
    voiceError,
    setVoiceStatusMessage,
    clearVoiceError: () => setVoiceError(null),
    startListening,
    stopListening,
    cancelListening,
    speakText,
    cancelSpeech,
  };
}
