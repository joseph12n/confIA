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
  onInterimText?: (text: string) => void;
  onTranscriptReady: (text: string) => void;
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
  speakText: (text: string, onDone?: () => void) => void;
  cancelSpeech: () => void;
}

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
  onInterimText,
  onTranscriptReady,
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
  const abortedRef = useRef<boolean>(false);
  const onInterimRef = useRef(onInterimText);
  const onReadyRef = useRef(onTranscriptReady);
  onInterimRef.current = onInterimText;
  onReadyRef.current = onTranscriptReady;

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

  const cancelSpeech = useCallback(() => {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setIsSpeaking(false);
  }, []);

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
      stopRecognitionOnly();
      stopMeterAndStream();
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

      if (!recorderBlob || recorderBlob.size < 256) {
        setVoiceStatusMessage(null);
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
    [stopMeterAndStream, stopRecognitionOnly, transcribeClip]
  );

  const stopListening = useCallback(() => {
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

    let stream: MediaStream | null = null;
    try {
      if (navigator.mediaDevices?.getUserMedia) {
        stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        mediaStreamRef.current = stream;

        const AudioCtx = window.AudioContext;
        if (AudioCtx) {
          const ctx = new AudioCtx();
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
            setMicLevel(Math.min(1, avg / 96));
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
            // Si Web Speech falla por red/motor del navegador, el MediaRecorder
            // respalda la transcripción al detener la escucha.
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
    setVoiceStatusMessage("Te escucho… toca detener al terminar tu frase");
  }, [
    cancelSpeech,
    finalizeAudioSession,
    isListening,
    isTranscribing,
    stopMeterAndStream,
  ]);

  const speakText = useCallback(
    (text: string, onDone?: () => void) => {
      if (
        !ttsEnabled ||
        typeof window === "undefined" ||
        !("speechSynthesis" in window)
      ) {
        onDone?.();
        return;
      }

      cancelSpeech();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = "es-CO";
      utterance.rate = 1.02;

      const esVoice =
        voicesRef.current.find((v) => v.lang.toLowerCase() === "es-co") ??
        voicesRef.current.find((v) => v.lang.toLowerCase().startsWith("es"));
      if (esVoice) utterance.voice = esVoice;

      utterance.onstart = () => {
        setIsSpeaking(true);
        setVoiceStatusMessage("El ciudadano está hablando…");
      };

      const finish = () => {
        setIsSpeaking(false);
        setVoiceStatusMessage(null);
        onDone?.();
      };

      utterance.onend = finish;
      utterance.onerror = finish;
      window.speechSynthesis.speak(utterance);
    },
    [cancelSpeech, ttsEnabled]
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

    return () => {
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
