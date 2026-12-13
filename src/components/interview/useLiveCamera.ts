"use client";

import { useCallback, useEffect, useRef, useState, type RefObject } from "react";
import type { NonVerbalActionId } from "@/lib/non-verbal";
import type { CameraSummaryInput } from "@/lib/schemas";

export interface GestureObservation {
  nonVerbalAction: NonVerbalActionId | null;
  expressionLabel: string;
  observation: string;
  visualContext: string;
  presenceScore: number | null;
  capturedAt: number;
}

export interface UseLiveCameraOptions {
  paused?: boolean;
}

export interface UseLiveCameraResult {
  videoRef: RefObject<HTMLVideoElement | null>;
  setVideoRef: (node: HTMLVideoElement | null) => void;
  cameraSupported: boolean;
  isCameraOn: boolean;
  isAnalyzingGesture: boolean;
  cameraError: string | null;
  lastGesture: GestureObservation | null;
  samplesCount: number;
  toggleCamera: () => Promise<void>;
  stopCamera: () => void;
  analyzeCurrentMoment: () => Promise<GestureObservation | null>;
  getFreshObservation: (maxAgeMs?: number) => Promise<GestureObservation | null>;
  getCameraSummary: () => CameraSummaryInput;
  resetCameraSession: () => void;
}

const MAX_HISTORY_SAMPLES = 30;
const AUTO_POLL_INTERVAL_MS = 10_000;

export function useLiveCamera(
  options: UseLiveCameraOptions = {}
): UseLiveCameraResult {
  const paused = Boolean(options.paused);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const isAnalyzingRef = useRef(false);
  const historyRef = useRef<GestureObservation[]>([]);
  const everEnabledRef = useRef(false);

  const [cameraSupported, setCameraSupported] = useState(false);
  const [isCameraOn, setIsCameraOn] = useState(false);
  const [isAnalyzingGesture, setIsAnalyzingGesture] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [lastGesture, setLastGesture] = useState<GestureObservation | null>(
    null
  );
  const [samplesCount, setSamplesCount] = useState(0);

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) {
        track.stop();
      }
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setIsCameraOn(false);
  }, []);

  const toggleCamera = useCallback(async () => {
    if (isCameraOn) {
      stopCamera();
      setCameraError(null);
      return;
    }

    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      setCameraError("Tu navegador no soporta cámara en vivo.");
      return;
    }

    setCameraError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: "user",
          width: { ideal: 480 },
          height: { ideal: 360 },
        },
        audio: false,
      });
      streamRef.current = stream;
      everEnabledRef.current = true;
      setIsCameraOn(true);
    } catch (err) {
      const name = err instanceof DOMException ? err.name : "";
      setCameraError(
        name === "NotAllowedError"
          ? "Permiso de cámara denegado. Puedes practicar igual sin cámara."
          : "No pudimos abrir la cámara. Puedes continuar por voz o texto."
      );
      stopCamera();
    }
  }, [isCameraOn, stopCamera]);

  useEffect(() => {
    if (!isCameraOn || !videoRef.current || !streamRef.current) return;
    videoRef.current.srcObject = streamRef.current;
    void videoRef.current.play().catch(() => undefined);
  }, [isCameraOn]);

  const setVideoRef = useCallback((node: HTMLVideoElement | null) => {
    videoRef.current = node;
    if (node && streamRef.current && node.srcObject !== streamRef.current) {
      node.srcObject = streamRef.current;
      void node.play().catch(() => undefined);
    }
  }, []);

  useEffect(() => {
    if (typeof navigator !== "undefined") {
      setCameraSupported(Boolean(navigator.mediaDevices?.getUserMedia));
    }
    return () => {
      stopCamera();
      historyRef.current = [];
    };
  }, [stopCamera]);

  const analyzeCurrentMoment = useCallback(async () => {
    const video = videoRef.current;
    if (!isCameraOn || !video || video.readyState < 2 || isAnalyzingRef.current) {
      return null;
    }

    const canvas = document.createElement("canvas");
    canvas.width = 480;
    canvas.height = 360;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;

    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL("image/jpeg", 0.72);
    const frameBase64 = dataUrl.split(",")[1] ?? "";
    if (!frameBase64) return null;

    isAnalyzingRef.current = true;
    setIsAnalyzingGesture(true);
    try {
      const res = await fetch("/api/voice/gesture", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        cache: "no-store",
        body: JSON.stringify({ frameBase64, mimeType: "image/jpeg" }),
      });
      if (!res.ok) return null;
      const raw = (await res.json()) as Partial<GestureObservation>;
      const result: GestureObservation = {
        nonVerbalAction: raw.nonVerbalAction ?? null,
        expressionLabel: raw.expressionLabel || "Cámara activa",
        observation: raw.observation ?? "",
        visualContext: raw.visualContext ?? "",
        presenceScore:
          typeof raw.presenceScore === "number" ? raw.presenceScore : null,
        capturedAt: Date.now(),
      };
      setLastGesture(result);
      if (result.presenceScore !== null || result.observation.length > 0) {
        const nextHistory = [...historyRef.current, result].slice(
          -MAX_HISTORY_SAMPLES
        );
        historyRef.current = nextHistory;
        setSamplesCount(nextHistory.length);
      }
      return result;
    } catch {
      return null;
    } finally {
      isAnalyzingRef.current = false;
      setIsAnalyzingGesture(false);
    }
  }, [isCameraOn]);

  useEffect(() => {
    if (!isCameraOn || paused) return;

    const initialTimer = window.setTimeout(() => {
      void analyzeCurrentMoment();
    }, 1200);

    const intervalId = window.setInterval(() => {
      void analyzeCurrentMoment();
    }, AUTO_POLL_INTERVAL_MS);

    return () => {
      window.clearTimeout(initialTimer);
      window.clearInterval(intervalId);
    };
  }, [analyzeCurrentMoment, isCameraOn, paused]);

  const getFreshObservation = useCallback(
    async (maxAgeMs = 12_000): Promise<GestureObservation | null> => {
      if (!isCameraOn) return null;
      const latest = historyRef.current.at(-1) ?? lastGesture;
      if (latest && Date.now() - latest.capturedAt <= maxAgeMs) {
        return latest;
      }
      return analyzeCurrentMoment();
    },
    [analyzeCurrentMoment, isCameraOn, lastGesture]
  );

  const getCameraSummary = useCallback((): CameraSummaryInput => {
    const history = historyRef.current;
    const scored = history
      .map((item) => item.presenceScore)
      .filter((score): score is number => typeof score === "number");

    const averagePresenceRaw =
      scored.length > 0
        ? Math.round(
            (scored.reduce((sum, score) => sum + score, 0) / scored.length) * 10
          ) / 10
        : null;

    const labelCounts = new Map<string, number>();
    for (const item of history) {
      if (
        item.expressionLabel &&
        item.expressionLabel !== "Cámara activa" &&
        item.expressionLabel !== "Encuadre no visible"
      ) {
        labelCounts.set(
          item.expressionLabel,
          (labelCounts.get(item.expressionLabel) ?? 0) + 1
        );
      }
    }

    let dominantExpression: string | null = null;
    let topCount = 0;
    for (const [label, count] of labelCounts) {
      if (count > topCount) {
        dominantExpression = label;
        topCount = count;
      }
    }
    if (!dominantExpression && lastGesture?.expressionLabel) {
      dominantExpression = lastGesture.expressionLabel;
    }

    const highlights = Array.from(
      new Set(
        history
          .flatMap((item) => [item.observation, item.visualContext])
          .map((line) => line.trim())
          .filter((line) => line.length > 0)
      )
    ).slice(0, 4);

    return {
      enabled: everEnabledRef.current || isCameraOn || history.length > 0,
      samplesCount: history.length,
      averagePresenceRaw,
      dominantExpression,
      highlights,
    };
  }, [isCameraOn, lastGesture]);

  const resetCameraSession = useCallback(() => {
    historyRef.current = [];
    everEnabledRef.current = isCameraOn;
    setSamplesCount(0);
    setLastGesture(null);
  }, [isCameraOn]);

  return {
    videoRef,
    setVideoRef,
    cameraSupported,
    isCameraOn,
    isAnalyzingGesture,
    cameraError,
    lastGesture,
    samplesCount,
    toggleCamera,
    stopCamera,
    analyzeCurrentMoment,
    getFreshObservation,
    getCameraSummary,
    resetCameraSession,
  };
}
