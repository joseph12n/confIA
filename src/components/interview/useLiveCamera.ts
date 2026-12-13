"use client";

import { useCallback, useEffect, useRef, useState, type RefObject } from "react";
import type { NonVerbalActionId } from "@/lib/non-verbal";

export interface GestureObservation {
  nonVerbalAction: NonVerbalActionId | null;
  expressionLabel: string;
  observation: string;
}

export interface UseLiveCameraResult {
  videoRef: RefObject<HTMLVideoElement | null>;
  cameraSupported: boolean;
  isCameraOn: boolean;
  isAnalyzingGesture: boolean;
  cameraError: string | null;
  lastGesture: GestureObservation | null;
  toggleCamera: () => Promise<void>;
  stopCamera: () => void;
  analyzeCurrentMoment: () => Promise<GestureObservation | null>;
}

export function useLiveCamera(): UseLiveCameraResult {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [cameraSupported, setCameraSupported] = useState(false);
  const [isCameraOn, setIsCameraOn] = useState(false);
  const [isAnalyzingGesture, setIsAnalyzingGesture] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [lastGesture, setLastGesture] = useState<GestureObservation | null>(
    null
  );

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
          width: { ideal: 320 },
          height: { ideal: 240 },
        },
        audio: false,
      });
      streamRef.current = stream;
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

  useEffect(() => {
    if (typeof navigator !== "undefined") {
      setCameraSupported(Boolean(navigator.mediaDevices?.getUserMedia));
    }
    return () => {
      stopCamera();
    };
  }, [stopCamera]);

  const analyzeCurrentMoment = useCallback(async () => {
    const video = videoRef.current;
    if (!isCameraOn || !video || video.readyState < 2) {
      return null;
    }

    const canvas = document.createElement("canvas");
    canvas.width = 320;
    canvas.height = 240;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;

    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL("image/jpeg", 0.65);
    const frameBase64 = dataUrl.split(",")[1] ?? "";
    if (!frameBase64) return null;

    setIsAnalyzingGesture(true);
    try {
      const res = await fetch("/api/voice/gesture", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ frameBase64, mimeType: "image/jpeg" }),
      });
      if (!res.ok) return null;
      const result = (await res.json()) as GestureObservation;
      setLastGesture(result);
      return result;
    } catch {
      return null;
    } finally {
      setIsAnalyzingGesture(false);
    }
  }, [isCameraOn]);

  return {
    videoRef,
    cameraSupported,
    isCameraOn,
    isAnalyzingGesture,
    cameraError,
    lastGesture,
    toggleCamera,
    stopCamera,
    analyzeCurrentMoment,
  };
}
