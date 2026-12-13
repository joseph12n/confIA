"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  CheckCircle,
  Loader2,
  Mic,
  MicOff,
  PauseCircle,
  Radio,
  Send,
  Volume2,
  VolumeX,
} from "lucide-react";
import { EmotionalPausePanel } from "@/components/interview/EmotionalPausePanel";
import { announcePracticeCompleted } from "@/components/auth/practice-event";
import { EvaluationReport } from "@/components/interview/EvaluationReport";
import {
  getNonVerbalActionMeta,
  RESPECTFUL_HANDOFF_SCRIPT,
  TURN_SELECTOR_ACTIONS,
} from "@/lib/non-verbal";
import type {
  ChatResponse,
  Entity,
  EvaluateResponse,
  NonVerbalAction,
  Scenario,
  TranscriptTurn,
} from "@/lib/schemas";

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  0: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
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

export function InterviewBooth() {
  const [entities, setEntities] = useState<Entity[]>([]);
  const [scenarios, setScenarios] = useState<Scenario[]>([]);
  const [selectedEntityId, setSelectedEntityId] = useState<string>("");
  const [selectedScenarioId, setSelectedScenarioId] = useState<string>("");
  const [serverName, setServerName] = useState<string>("Camila Rojas — Red CADE");

  const [transcript, setTranscript] = useState<TranscriptTurn[]>([]);
  const [inputText, setInputText] = useState<string>("");
  const [emotionLevel, setEmotionLevel] = useState<"low" | "medium" | "high">(
    "medium"
  );
  const [highTensionStreak, setHighTensionStreak] = useState<number>(0);
  const [shouldWrapUp, setShouldWrapUp] = useState<boolean>(false);

  const [selectedNonVerbal, setSelectedNonVerbal] =
    useState<NonVerbalAction | null>(null);
  const [pendingEmotionalPause, setPendingEmotionalPause] =
    useState<boolean>(false);
  const [showPausePanel, setShowPausePanel] = useState<boolean>(false);

  const [isLoadingInitial, setIsLoadingInitial] = useState<boolean>(true);
  const [isSendingTurn, setIsSendingTurn] = useState<boolean>(false);
  const [isEvaluating, setIsEvaluating] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [evaluation, setEvaluation] = useState<EvaluateResponse | null>(null);

  const [ttsEnabled, setTtsEnabled] = useState<boolean>(true);
  const [conversationalMode, setConversationalMode] = useState<boolean>(false);
  const [isSpeaking, setIsSpeaking] = useState<boolean>(false);
  const [isListening, setIsListening] = useState<boolean>(false);
  const [speechSupported, setSpeechSupported] = useState<boolean>(false);
  const [voiceStatusMessage, setVoiceStatusMessage] = useState<string | null>(
    null
  );

  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const voicesRef = useRef<SpeechSynthesisVoice[]>([]);
  const autoListenTimerRef = useRef<number | null>(null);

  // Refs sincronizados para evitar cierres obsoletos en callbacks de Web Speech API
  const conversationalModeRef = useRef<boolean>(false);
  const isSendingTurnRef = useRef<boolean>(false);
  const serverTurnsCountRef = useRef<number>(0);
  const showPausePanelRef = useRef<boolean>(false);
  const latestInputRef = useRef<string>("");
  const transcriptRef = useRef<TranscriptTurn[]>([]);
  const selectedEntityIdRef = useRef<string>("");
  const selectedScenarioIdRef = useRef<string>("");
  const selectedNonVerbalRef = useRef<NonVerbalAction | null>(null);
  const pendingEmotionalPauseRef = useRef<boolean>(false);

  const serverTurnsCount = useMemo(
    () => transcript.filter((t) => t.role === "server").length,
    [transcript]
  );

  conversationalModeRef.current = conversationalMode;
  isSendingTurnRef.current = isSendingTurn;
  serverTurnsCountRef.current = serverTurnsCount;
  showPausePanelRef.current = showPausePanel;
  latestInputRef.current = inputText;
  transcriptRef.current = transcript;
  selectedEntityIdRef.current = selectedEntityId;
  selectedScenarioIdRef.current = selectedScenarioId;
  selectedNonVerbalRef.current = selectedNonVerbal;
  pendingEmotionalPauseRef.current = pendingEmotionalPause;

  const clearAutoListenTimer = useCallback(() => {
    if (autoListenTimerRef.current !== null && typeof window !== "undefined") {
      window.clearTimeout(autoListenTimerRef.current);
      autoListenTimerRef.current = null;
    }
  }, []);

  const stopVoiceRecognition = useCallback(() => {
    clearAutoListenTimer();
    if (recognitionRef.current) {
      recognitionRef.current.onresult = null;
      recognitionRef.current.onerror = null;
      recognitionRef.current.onend = null;
      try {
        recognitionRef.current.stop();
      } catch {
        // Ignorar si el reconocimiento ya se había detenido
      }
      recognitionRef.current = null;
    }
    setIsListening(false);
  }, [clearAutoListenTimer]);

  const cancelSpeech = useCallback(() => {
    clearAutoListenTimer();
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setIsSpeaking(false);
  }, [clearAutoListenTimer]);

  useEffect(() => {
    if (typeof window === "undefined") return;

    const win = window as unknown as {
      SpeechRecognition?: SpeechRecognitionConstructor;
      webkitSpeechRecognition?: SpeechRecognitionConstructor;
    };
    setSpeechSupported(
      Boolean(win.SpeechRecognition || win.webkitSpeechRecognition)
    );

    if ("speechSynthesis" in window) {
      const loadVoices = () => {
        voicesRef.current = window.speechSynthesis.getVoices();
      };
      loadVoices();
      window.speechSynthesis.onvoiceschanged = loadVoices;
    }

    return () => {
      clearAutoListenTimer();
      if ("speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
      recognitionRef.current?.stop();
    };
  }, [clearAutoListenTimer]);

  const submitServerTurnRef = useRef<(text: string) => Promise<void>>(
    async () => {}
  );

  const startVoiceRecognition = useCallback(() => {
    if (
      !speechSupported ||
      typeof window === "undefined" ||
      serverTurnsCountRef.current >= 4 ||
      isSendingTurnRef.current ||
      showPausePanelRef.current
    ) {
      return;
    }

    // Blindaje anti-eco: cancelar cualquier TTS activo antes de abrir micrófono
    cancelSpeech();

    const win = window as unknown as {
      SpeechRecognition?: SpeechRecognitionConstructor;
      webkitSpeechRecognition?: SpeechRecognitionConstructor;
    };
    const Recognition = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!Recognition) return;

    const recognition = new Recognition();
    recognition.lang = "es-CO";
    recognition.interimResults = true;
    recognition.continuous = false;

    recognition.onresult = (event) => {
      let combined = "";
      for (let i = 0; i < event.results.length; i += 1) {
        combined += event.results[i][0].transcript;
      }
      const nextText = combined.trim();
      latestInputRef.current = nextText;
      setInputText(nextText);
    };

    recognition.onerror = () => {
      setIsListening(false);
      setVoiceStatusMessage(
        "No se detectó audio claro. Puedes reintentar o responder por teclado."
      );
    };

    recognition.onend = () => {
      setIsListening(false);
      recognitionRef.current = null;
      const captured = latestInputRef.current.trim();
      if (
        conversationalModeRef.current &&
        !showPausePanelRef.current &&
        !isSendingTurnRef.current &&
        serverTurnsCountRef.current < 4 &&
        captured.length > 0
      ) {
        void submitServerTurnRef.current(captured);
      }
    };

    recognitionRef.current = recognition;
    setVoiceStatusMessage("Escuchando en español (es-CO)...");
    setIsListening(true);
    try {
      recognition.start();
    } catch {
      setIsListening(false);
      recognitionRef.current = null;
    }
  }, [cancelSpeech, speechSupported]);

  const speakCitizenText = useCallback(
    (text: string, allowAutoListen = true) => {
      if (
        !ttsEnabled ||
        typeof window === "undefined" ||
        !("speechSynthesis" in window)
      ) {
        if (
          allowAutoListen &&
          conversationalModeRef.current &&
          !showPausePanelRef.current &&
          serverTurnsCountRef.current < 4
        ) {
          autoListenTimerRef.current = window.setTimeout(() => {
            startVoiceRecognition();
          }, 350);
        }
        return;
      }

      stopVoiceRecognition();
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = "es-CO";
      utterance.rate = 1.02;

      const esVoice =
        voicesRef.current.find((v) => v.lang.toLowerCase() === "es-co") ??
        voicesRef.current.find((v) => v.lang.toLowerCase().startsWith("es"));
      if (esVoice) {
        utterance.voice = esVoice;
      }

      utterance.onstart = () => {
        setIsSpeaking(true);
        setVoiceStatusMessage("Ciudadano hablando (micrófono silenciado anti-eco)...");
      };

      const handleSpeechFinish = () => {
        setIsSpeaking(false);
        setVoiceStatusMessage(null);
        if (
          allowAutoListen &&
          conversationalModeRef.current &&
          !showPausePanelRef.current &&
          !isSendingTurnRef.current &&
          serverTurnsCountRef.current < 4
        ) {
          // Pausa de 350ms tras finalizar TTS para evitar eco residual en el micrófono
          autoListenTimerRef.current = window.setTimeout(() => {
            startVoiceRecognition();
          }, 350);
        }
      };

      utterance.onend = handleSpeechFinish;
      utterance.onerror = handleSpeechFinish;

      window.speechSynthesis.speak(utterance);
    },
    [startVoiceRecognition, stopVoiceRecognition, ttsEnabled]
  );

  useEffect(() => {
    let active = true;
    async function loadCatalog() {
      try {
        const res = await fetch("/api/entities", { cache: "no-store" });
        if (!res.ok) throw new Error("No se pudieron cargar las entidades.");
        const data = (await res.json()) as {
          entities: Entity[];
          scenarios: Scenario[];
        };
        if (!active) return;

        setEntities(data.entities);
        setScenarios(data.scenarios);

        const requestedScenarioId = new URLSearchParams(
          window.location.search
        ).get("scenario");
        const requestedScenario =
          data.scenarios.find((s) => s.id === requestedScenarioId) ?? null;
        const firstEntity = data.entities[0];
        const initialEntityId = requestedScenario?.entityId ?? firstEntity?.id;

        if (initialEntityId) {
          setSelectedEntityId(initialEntityId);
          const initialScenario =
            requestedScenario ??
            data.scenarios.find((s) => s.entityId === initialEntityId) ??
            null;
          if (initialScenario) {
            setSelectedScenarioId(initialScenario.id);
            setTranscript([
              { role: "citizen", text: initialScenario.initialMessage },
            ]);
          }
        }
      } catch {
        if (active) {
          setErrorMessage(
            "Error cargando el catálogo de entidades y escenarios."
          );
        }
      } finally {
        if (active) setIsLoadingInitial(false);
      }
    }
    void loadCatalog();
    return () => {
      active = false;
    };
  }, []);

  const entityScenarios = useMemo(
    () => scenarios.filter((s) => s.entityId === selectedEntityId),
    [scenarios, selectedEntityId]
  );

  const activeScenario = useMemo(
    () => entityScenarios.find((s) => s.id === selectedScenarioId) ?? null,
    [entityScenarios, selectedScenarioId]
  );

  function resetInterviewWithScenario(scenario: Scenario | null) {
    cancelSpeech();
    stopVoiceRecognition();
    setConversationalMode(false);
    setVoiceStatusMessage(null);
    setEvaluation(null);
    setErrorMessage(null);
    setShouldWrapUp(false);
    setEmotionLevel("medium");
    setHighTensionStreak(0);
    setSelectedNonVerbal(null);
    setPendingEmotionalPause(false);
    setShowPausePanel(false);
    setInputText("");
    latestInputRef.current = "";
    setTranscript(
      scenario ? [{ role: "citizen", text: scenario.initialMessage }] : []
    );
  }

  function handleEntityChange(newEntityId: string) {
    setSelectedEntityId(newEntityId);
    const firstScenario =
      scenarios.find((s) => s.entityId === newEntityId) ?? null;
    setSelectedScenarioId(firstScenario?.id ?? "");
    resetInterviewWithScenario(firstScenario);
  }

  function handleScenarioChange(newScenarioId: string) {
    setSelectedScenarioId(newScenarioId);
    const found =
      entityScenarios.find((s) => s.id === newScenarioId) ?? null;
    resetInterviewWithScenario(found);
  }

  function toggleVoiceInput() {
    if (
      !speechSupported ||
      typeof window === "undefined" ||
      serverTurnsCount >= 4 ||
      isSendingTurn
    ) {
      return;
    }

    if (isListening) {
      stopVoiceRecognition();
      setVoiceStatusMessage(null);
      return;
    }

    startVoiceRecognition();
  }

  function toggleConversationalMode() {
    if (!speechSupported) return;
    if (conversationalMode) {
      setConversationalMode(false);
      stopVoiceRecognition();
      setVoiceStatusMessage("Modo conversacional pausado. Continúa por teclado o voz manual.");
      return;
    }
    setTtsEnabled(true);
    setConversationalMode(true);
    setShowPausePanel(false);
    if (serverTurnsCount < 4 && !isSendingTurn) {
      startVoiceRecognition();
    }
  }

  const submitServerTurn = useCallback(
    async (textToSend: string) => {
      const trimmed = textToSend.trim();
      const currentEntityId = selectedEntityIdRef.current;
      const currentScenarioId = selectedScenarioIdRef.current;
      const currentTranscript = transcriptRef.current;
      const currentServerTurns = currentTranscript.filter(
        (t) => t.role === "server"
      ).length;

      if (
        !trimmed ||
        !currentEntityId ||
        !currentScenarioId ||
        isSendingTurnRef.current ||
        currentServerTurns >= 4
      ) {
        return;
      }

      cancelSpeech();
      stopVoiceRecognition();

      const serverTurn: TranscriptTurn = {
        role: "server",
        text: trimmed,
        ...(selectedNonVerbalRef.current
          ? { nonVerbalAction: selectedNonVerbalRef.current }
          : {}),
        ...(pendingEmotionalPauseRef.current
          ? { emotionalPauseUsed: true }
          : {}),
      };

      const updatedTranscript: TranscriptTurn[] = [
        ...currentTranscript,
        serverTurn,
      ];
      setTranscript(updatedTranscript);
      setInputText("");
      latestInputRef.current = "";
      setSelectedNonVerbal(null);
      setPendingEmotionalPause(false);
      setErrorMessage(null);
      setVoiceStatusMessage(null);
      setIsSendingTurn(true);

      try {
        const res = await fetch("/api/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            entityId: currentEntityId,
            scenarioId: currentScenarioId,
            transcript: updatedTranscript,
          }),
        });

        if (!res.ok) {
          throw new Error("Falló la respuesta del ciudadano simulado.");
        }

        const data = (await res.json()) as ChatResponse;
        setTranscript((prev) => [
          ...prev,
          { role: "citizen", text: data.reply },
        ]);
        setEmotionLevel(data.emotionLevel);
        setHighTensionStreak((prev) =>
          data.emotionLevel === "high" ? prev + 1 : 0
        );
        setShouldWrapUp(data.shouldWrapUp);

        const nextServerTurns = currentServerTurns + 1;
        const allowAutoListen =
          conversationalModeRef.current &&
          !data.shouldWrapUp &&
          nextServerTurns < 4;
        if (data.shouldWrapUp && conversationalModeRef.current) {
          setConversationalMode(false);
        }
        speakCitizenText(data.reply, allowAutoListen);
      } catch {
        setErrorMessage("No fue posible recibir la respuesta del ciudadano.");
        setConversationalMode(false);
      } finally {
        setIsSendingTurn(false);
      }
    },
    [cancelSpeech, speakCitizenText, stopVoiceRecognition]
  );

  submitServerTurnRef.current = submitServerTurn;

  async function handleSendTurn(e: React.FormEvent) {
    e.preventDefault();
    await submitServerTurn(inputText);
  }

  function handleOpenPausePanel() {
    cancelSpeech();
    stopVoiceRecognition();
    setConversationalMode(false);
    setVoiceStatusMessage("Práctica pausada para regulación emocional.");
    setShowPausePanel(true);
  }

  function handleResumeCalm() {
    setShowPausePanel(false);
    setSelectedNonVerbal("calm_tone_offer_seat");
    setPendingEmotionalPause(true);
    setVoiceStatusMessage(
      "Regulación aplicada: se registrará la pausa emocional en tu siguiente turno."
    );
  }

  function handleRequestHandoff() {
    setShowPausePanel(false);
    setConversationalMode(false);
    setSelectedNonVerbal("respectful_handoff_pause");
    setPendingEmotionalPause(true);
    setInputText(RESPECTFUL_HANDOFF_SCRIPT);
    latestInputRef.current = RESPECTFUL_HANDOFF_SCRIPT;
    setVoiceStatusMessage(
      "Guion de relevo respetuoso cargado. Puedes ajustarlo y enviarlo por teclado."
    );
  }

  async function handleEvaluate() {
    if (
      serverTurnsCount === 0 ||
      !selectedEntityId ||
      !selectedScenarioId ||
      isEvaluating
    ) {
      return;
    }

    cancelSpeech();
    stopVoiceRecognition();
    setConversationalMode(false);
    setShowPausePanel(false);
    setIsEvaluating(true);
    setErrorMessage(null);

    try {
      const res = await fetch("/api/evaluate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          entityId: selectedEntityId,
          scenarioId: selectedScenarioId,
          serverName: serverName.trim() || "Servidor Demo",
          transcript,
        }),
      });

      if (!res.ok) {
        if (res.status === 400) {
          const err = (await res.json().catch(() => null)) as {
            error?: string;
            issues?: { fieldErrors?: Record<string, string[]> };
          } | null;
          const detail =
            err?.issues?.fieldErrors?.serverName?.[0] ??
            err?.error ??
            "Revisa los datos de la práctica.";
          throw new Error(detail);
        }
        throw new Error("No fue posible evaluar la sesión.");
      }

      const result = (await res.json()) as EvaluateResponse;
      setEvaluation(result);
      announcePracticeCompleted();
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : "Ocurrió un error al ejecutar el Evaluador de Confianza."
      );
    } finally {
      setIsEvaluating(false);
    }
  }

  if (isLoadingInitial) {
    return (
      <div className="flex items-center gap-2 rounded-lg border border-[#E2E8F0] bg-white p-8 text-sm text-[#475569]">
        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
        Cargando escenarios de Cuidadores de la Confianza...
      </div>
    );
  }

  if (evaluation) {
    return (
      <EvaluationReport
        evaluation={evaluation}
        onReset={() => resetInterviewWithScenario(activeScenario)}
      />
    );
  }

  const readyToHighlightFinish = serverTurnsCount >= 3 || shouldWrapUp;
  const emotionalLoadStatus =
    highTensionStreak >= 2
      ? {
          label: "Sobrecarga",
          badge: "border-[#FECACA] bg-[#FEF2F2] text-[#DC2626]",
        }
      : emotionLevel === "high"
      ? {
          label: "Elevada",
          badge: "border-[#FDE68A] bg-[#FFFBEB] text-[#D97706]",
        }
      : {
          label: "Estable",
          badge: "border-[#A7F3D0] bg-[#ECFDF5] text-[#059669]",
        };

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      {/* Panel izquierdo: configuración de la práctica */}
      <aside className="space-y-4 lg:col-span-4">
        <div className="rounded-lg border border-[#E2E8F0] bg-white p-5">
          <h1 className="text-lg font-bold text-[#0F172A]">
            Cabina de Micro-Práctica (2 min)
          </h1>
          <p className="mt-1 text-xs leading-relaxed text-[#475569]">
            Simula una atención real en ventanilla en 3–4 turnos y recibe
            evaluación calibrada según el Manual de Servicio v3.
          </p>

          <div className="mt-4 space-y-3.5">
            <div>
              <label
                htmlFor="entity-select"
                className="block text-xs font-semibold text-[#0F172A]"
              >
                Entidad distrital
              </label>
              <select
                id="entity-select"
                value={selectedEntityId}
                onChange={(e) => handleEntityChange(e.target.value)}
                className="mt-1 w-full rounded-md border border-[#E2E8F0] bg-white px-3 py-2 text-sm text-[#0F172A]"
              >
                {entities.map((ent) => (
                  <option key={ent.id} value={ent.id}>
                    {ent.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="scenario-select"
                className="block text-xs font-semibold text-[#0F172A]"
              >
                Escenario de ventanilla
              </label>
              <select
                id="scenario-select"
                value={selectedScenarioId}
                onChange={(e) => handleScenarioChange(e.target.value)}
                className="mt-1 w-full rounded-md border border-[#E2E8F0] bg-white px-3 py-2 text-sm text-[#0F172A]"
              >
                {entityScenarios.map((sc) => (
                  <option key={sc.id} value={sc.id}>
                    {sc.title}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="server-alias"
                className="block text-xs font-semibold text-[#0F172A]"
              >
                Alias demo del servidor (sin PII real)
              </label>
              <input
                id="server-alias"
                type="text"
                value={serverName}
                onChange={(e) => setServerName(e.target.value)}
                maxLength={80}
                autoComplete="off"
                aria-describedby="server-alias-hint"
                placeholder="Camila Rojas — Red CADE"
                className="mt-1 w-full rounded-md border border-[#E2E8F0] bg-white px-3 py-2 text-sm text-[#0F172A]"
              />
              <p id="server-alias-hint" className="mt-1 text-[11px] text-[#475569]">
                Alias de demostración. No uses nombres reales, correos ni
                números de documento.
              </p>
            </div>
          </div>
        </div>

        {activeScenario && (
          <div className="rounded-lg border border-[#E2E8F0] bg-white p-5">
            <div className="text-xs font-semibold uppercase tracking-wide text-[#1E3A8A]">
              Contexto del Caso
            </div>
            <p className="mt-1.5 text-sm leading-relaxed text-[#0F172A]">
              {activeScenario.tramiteContext}
            </p>
            <p className="mt-2 text-xs text-[#475569]">
              <strong className="text-[#0F172A]">Ciudadano:</strong>{" "}
              {activeScenario.citizenPersona}
            </p>

            <div className="mt-4 border-t border-[#E2E8F0] pt-3">
              <div className="text-xs font-semibold text-[#0F172A]">
                Puntos clave del protocolo
              </div>
              <ul className="mt-2 space-y-1.5 text-xs text-[#475569]">
                {activeScenario.protocolPoints.map((point, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <span className="tabular-nums font-semibold text-[#1E3A8A]">
                      {idx + 1}.
                    </span>
                    <span>{point}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        )}
      </aside>

      {/* Panel derecho: conversación tú a tú */}
      <section className="flex flex-col rounded-lg border border-[#E2E8F0] bg-white lg:col-span-8">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E2E8F0] px-5 py-3.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="tabular-nums rounded border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1 text-xs font-semibold text-[#0F172A]">
              Turnos servidor: {serverTurnsCount} / 4
            </span>
            <span
              className={`rounded border px-2 py-0.5 text-xs font-medium ${
                emotionLevel === "high"
                  ? "border-[#FECACA] bg-[#FEF2F2] text-[#DC2626]"
                  : emotionLevel === "medium"
                  ? "border-[#FDE68A] bg-[#FFFBEB] text-[#D97706]"
                  : "border-[#A7F3D0] bg-[#ECFDF5] text-[#059669]"
              }`}
            >
              Tensión:{" "}
              {emotionLevel === "high"
                ? "Alta"
                : emotionLevel === "medium"
                ? "Media"
                : "Calma"}
            </span>
            <span
              className={`rounded border px-2 py-0.5 text-xs font-medium ${emotionalLoadStatus.badge}`}
            >
              Carga emocional: {emotionalLoadStatus.label}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleOpenPausePanel}
              aria-expanded={showPausePanel}
              className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs font-semibold ${
                emotionLevel === "high" || highTensionStreak >= 2
                  ? "border-[#D97706] bg-[#FFFBEB] text-[#D97706] hover:bg-amber-100"
                  : "border-[#E2E8F0] bg-[#F8FAFC] text-[#475569] hover:text-[#0F172A]"
              }`}
            >
              <PauseCircle className="h-3.5 w-3.5" aria-hidden="true" />
              Necesito pausa / Relevo
            </button>

            <button
              type="button"
              disabled={!speechSupported || serverTurnsCount >= 4}
              onClick={toggleConversationalMode}
              aria-pressed={conversationalMode}
              title={
                speechSupported
                  ? "Alterna voz del ciudadano y micrófono automático sin eco"
                  : "Modo conversacional por voz disponible en Chrome/Edge HTTPS"
              }
              className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs font-medium disabled:cursor-not-allowed disabled:opacity-50 ${
                conversationalMode
                  ? "border-[#1E3A8A] bg-[#EFF6FF] text-[#1E3A8A]"
                  : "border-[#E2E8F0] bg-[#F8FAFC] text-[#475569] hover:text-[#0F172A]"
              }`}
            >
              <Radio className="h-3.5 w-3.5" aria-hidden="true" />
              {conversationalMode ? "Conversacional activo" : "Modo conversacional"}
            </button>

            <button
              type="button"
              onClick={() => {
                if (ttsEnabled) cancelSpeech();
                setTtsEnabled((v) => !v);
              }}
              aria-pressed={ttsEnabled}
              aria-label={
                ttsEnabled
                  ? "Desactivar lectura en voz alta"
                  : "Activar lectura en voz alta"
              }
              className="inline-flex items-center gap-1.5 rounded-md border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1.5 text-xs font-medium text-[#475569] hover:text-[#0F172A]"
            >
              {ttsEnabled ? (
                <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <VolumeX className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              {ttsEnabled ? "Voz activa" : "Silencio"}
            </button>

            <button
              type="button"
              disabled={serverTurnsCount === 0 || isEvaluating}
              onClick={handleEvaluate}
              className={`inline-flex items-center gap-1.5 rounded-md px-3.5 py-1.5 text-xs font-semibold disabled:cursor-not-allowed disabled:opacity-50 ${
                readyToHighlightFinish
                  ? "bg-[#D97706] text-white hover:bg-[#B45309]"
                  : "bg-[#1E3A8A] text-white hover:bg-[#1E40AF]"
              }`}
            >
              {isEvaluating ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <CheckCircle className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              Finalizar y Evaluar
            </button>
          </div>
        </div>

        {showPausePanel && (
          <EmotionalPausePanel
            emotionLevel={emotionLevel}
            onClose={() => setShowPausePanel(false)}
            onResumeCalm={handleResumeCalm}
            onRequestHandoff={handleRequestHandoff}
          />
        )}

        <div
          role="log"
          aria-live="polite"
          aria-relevant="additions text"
          aria-label="Transcripción de la práctica"
          className="flex-1 space-y-3 overflow-y-auto p-5"
          style={{ minHeight: "320px", maxHeight: "440px" }}
        >
          {transcript.map((turn, index) => {
            const actionMeta = getNonVerbalActionMeta(turn.nonVerbalAction);
            return (
              <div
                key={index}
                className={`flex ${
                  turn.role === "server" ? "justify-end" : "justify-start"
                }`}
              >
                <div
                  className={`max-w-[85%] rounded-lg border px-4 py-3 text-sm leading-relaxed ${
                    turn.role === "server"
                      ? "border-[#1E3A8A] bg-[#1E3A8A] text-white"
                      : "border-[#E2E8F0] bg-[#F8FAFC] text-[#0F172A]"
                  }`}
                >
                  <div
                    className={`mb-1 text-[11px] font-semibold uppercase tracking-wide ${
                      turn.role === "server" ? "text-blue-100" : "text-[#475569]"
                    }`}
                  >
                    {turn.role === "server" ? "Tú (Servidor)" : "Ciudadano"}
                  </div>
                  <p>{turn.text}</p>
                  {turn.role === "server" &&
                    (actionMeta || turn.emotionalPauseUsed) && (
                      <div className="mt-2 flex flex-wrap gap-1.5 border-t border-blue-700/60 pt-1.5 text-[11px]">
                        {actionMeta && (
                          <span
                            className={`rounded px-1.5 py-0.5 font-medium ${
                              actionMeta.valence === "negative"
                                ? "bg-[#FEF2F2] text-[#DC2626]"
                                : "bg-blue-900/60 text-blue-100"
                            }`}
                          >
                            Acción: {actionMeta.shortBadge}
                          </span>
                        )}
                        {turn.emotionalPauseUsed && (
                          <span className="rounded bg-[#FFFBEB] px-1.5 py-0.5 font-medium text-[#D97706]">
                            Pausa emocional aplicada
                          </span>
                        )}
                      </div>
                    )}
                </div>
              </div>
            );
          })}

          {isSendingTurn && (
            <div className="flex items-center gap-2 text-xs text-[#475569]">
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              El ciudadano está respondiendo...
            </div>
          )}
        </div>

        {errorMessage && (
          <div
            role="alert"
            className="mx-5 mb-3 rounded-md border border-[#FECACA] bg-[#FEF2F2] px-3 py-2 text-xs text-[#DC2626]"
          >
            {errorMessage}
          </div>
        )}

        <form
          onSubmit={handleSendTurn}
          className="border-t border-[#E2E8F0] bg-[#F8FAFC] p-4"
        >
          {/* Selector de lenguaje no verbal / acción física del turno */}
          <div className="mb-3">
            <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] font-semibold uppercase tracking-wide text-[#475569]">
                Lenguaje no verbal / acción física del turno (opcional)
              </span>
              {(voiceStatusMessage || isSpeaking) && (
                <span className="text-[11px] font-medium text-[#1E3A8A]">
                  {voiceStatusMessage ?? "Ciudadano hablando..."}
                </span>
              )}
            </div>
            <div
              role="group"
              aria-label="Lenguaje no verbal y acción física del turno"
              className="flex flex-wrap gap-1.5"
            >
              {TURN_SELECTOR_ACTIONS.map((action) => {
                const isSelected = selectedNonVerbal === action.id;
                const isNegative = action.valence === "negative";
                return (
                  <button
                    key={action.id}
                    type="button"
                    disabled={serverTurnsCount >= 4 || isSendingTurn}
                    aria-pressed={isSelected}
                    onClick={() =>
                      setSelectedNonVerbal((prev) =>
                        prev === action.id ? null : action.id
                      )
                    }
                    className={`rounded-md border px-2.5 py-1 text-xs font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
                      isSelected
                        ? isNegative
                          ? "border-[#DC2626] bg-[#FEF2F2] text-[#DC2626]"
                          : "border-[#1E3A8A] bg-[#1E3A8A] text-white"
                        : isNegative
                        ? "border-[#FECACA] bg-white text-[#DC2626] hover:bg-[#FEF2F2]"
                        : "border-[#E2E8F0] bg-white text-[#475569] hover:border-[#1E3A8A] hover:text-[#0F172A]"
                    }`}
                  >
                    {action.label}
                  </button>
                );
              })}
              {pendingEmotionalPause && (
                <span className="inline-flex items-center rounded-md border border-[#FDE68A] bg-[#FFFBEB] px-2.5 py-1 text-xs font-semibold text-[#D97706]">
                  Pausa emocional activa para este turno
                </span>
              )}
            </div>
          </div>

          <div className="flex flex-col gap-2 sm:flex-row">
            <button
              type="button"
              onClick={toggleVoiceInput}
              disabled={!speechSupported || serverTurnsCount >= 4 || isSendingTurn}
              aria-pressed={isListening}
              aria-label={
                isListening
                  ? "Detener dictado por voz"
                  : "Hablar con dictado por voz en español"
              }
              title={
                speechSupported
                  ? "Hablar en español (es-CO)"
                  : "Dictado por voz disponible en Chrome/Edge HTTPS"
              }
              className={`inline-flex items-center justify-center gap-2 rounded-md border px-3.5 py-2.5 text-sm font-medium disabled:cursor-not-allowed disabled:opacity-50 ${
                isListening
                  ? "border-[#DC2626] bg-[#FEF2F2] text-[#DC2626]"
                  : "border-[#E2E8F0] bg-white text-[#0F172A] hover:bg-slate-50"
              }`}
            >
              {isListening ? (
                <>
                  <span className="voice-pulse-dot h-2.5 w-2.5 rounded-full bg-[#DC2626]" />
                  <MicOff className="h-4 w-4" aria-hidden="true" />
                  Detener
                </>
              ) : (
                <>
                  <Mic className="h-4 w-4" aria-hidden="true" />
                  Hablar
                </>
              )}
            </button>

            <label htmlFor="server-response" className="sr-only">
              Tu respuesta como servidor público
            </label>
            <input
              id="server-response"
              type="text"
              value={inputText}
              onChange={(e) => {
                latestInputRef.current = e.target.value;
                setInputText(e.target.value);
              }}
              maxLength={1500}
              autoComplete="off"
              disabled={serverTurnsCount >= 4}
              aria-describedby={
                serverTurnsCount >= 4 ? "turn-limit-hint" : undefined
              }
              placeholder="Responde con empatía, lenguaje claro y confirma el siguiente paso..."
              className="flex-1 rounded-md border border-[#E2E8F0] bg-white px-3.5 py-2.5 text-sm text-[#0F172A] disabled:cursor-not-allowed disabled:opacity-50"
            />

            <button
              type="submit"
              disabled={
                !inputText.trim() ||
                isSendingTurn ||
                serverTurnsCount >= 4
              }
              className="inline-flex items-center justify-center gap-2 rounded-md bg-[#1E3A8A] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#1E40AF] disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Send className="h-4 w-4" aria-hidden="true" />
              Enviar
            </button>
          </div>

          {serverTurnsCount >= 4 && (
            <p
              id="turn-limit-hint"
              className="mt-2 text-xs font-medium text-[#D97706]"
            >
              Alcanzaste el límite de 4 turnos. Finaliza y evalúa tu práctica.
            </p>
          )}
        </form>
      </section>
    </div>
  );
}
