"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  ArrowLeftIcon,
  ArrowRightIcon,
  CheckCircledIcon,
  ColumnsIcon,
  PauseIcon,
  PaperPlaneIcon,
  RadiobuttonIcon,
  ReloadIcon,
  SpeakerLoudIcon,
  SpeakerOffIcon,
} from "@radix-ui/react-icons";
import { BoothSidebar } from "@/components/interview/BoothSidebar";
import { MicIcon, MicOffIcon } from "@/components/interview/BoothIcons";
import { EmotionalPausePanel } from "@/components/interview/EmotionalPausePanel";
import { announcePracticeCompleted } from "@/components/auth/practice-event";
import { useSession } from "@/components/auth/use-session";
import { EvaluationReport } from "@/components/interview/EvaluationReport";
import { LessonProgress } from "@/components/interview/LessonProgress";
import { ParticleOrb, type OrbState } from "@/components/interview/ParticleOrb";
import { Alert, Badge, Button, IconButton, Skeleton, controlClasses } from "@/components/ui";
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
import { cn } from "@/lib/cn";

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

const MAX_SERVER_TURNS = 4;
const SIDEBAR_WIDTH = 400;

const ORB_STATUS: Record<OrbState, string> = {
  idle: "Ciudadano en espera de tu respuesta",
  listening: "Escuchando tu respuesta en español (es-CO)",
  thinking: "El ciudadano está respondiendo",
  speaking: "El ciudadano está hablando",
};

function useIsDesktop(): boolean {
  const [isDesktop, setIsDesktop] = useState(true);

  useEffect(() => {
    const query = window.matchMedia("(min-width: 1024px)");
    const update = () => setIsDesktop(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);

  return isDesktop;
}

export function InterviewBooth() {
  const { user } = useSession();
  const [entities, setEntities] = useState<Entity[]>([]);
  const [scenarios, setScenarios] = useState<Scenario[]>([]);
  const [selectedEntityId, setSelectedEntityId] = useState<string>("");
  const [selectedScenarioId, setSelectedScenarioId] = useState<string>("");
  // Sin identidad inventada: si hay sesión se propone el alias de la cuenta.
  const [serverName, setServerName] = useState<string>("");

  useEffect(() => {
    if (user?.displayAlias) {
      setServerName((current) =>
        current.trim().length === 0 ? user.displayAlias : current
      );
    }
  }, [user]);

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

  const isDesktop = useIsDesktop();
  const [isSidebarOpen, setIsSidebarOpen] = useState<boolean>(true);
  const [isMobileDrawerOpen, setIsMobileDrawerOpen] = useState<boolean>(false);

  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const voicesRef = useRef<SpeechSynthesisVoice[]>([]);
  const autoListenTimerRef = useRef<number | null>(null);
  const chatLogRef = useRef<HTMLDivElement | null>(null);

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
      serverTurnsCountRef.current >= MAX_SERVER_TURNS ||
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
        serverTurnsCountRef.current < MAX_SERVER_TURNS &&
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
          serverTurnsCountRef.current < MAX_SERVER_TURNS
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
          serverTurnsCountRef.current < MAX_SERVER_TURNS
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

  // Mantiene el último mensaje visible sin desplazar la página completa.
  useEffect(() => {
    const log = chatLogRef.current;
    if (!log) return;
    log.scrollTop = log.scrollHeight;
  }, [transcript, isSendingTurn]);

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
      serverTurnsCount >= MAX_SERVER_TURNS ||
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
    if (serverTurnsCount < MAX_SERVER_TURNS && !isSendingTurn) {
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
        currentServerTurns >= MAX_SERVER_TURNS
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
          nextServerTurns < MAX_SERVER_TURNS;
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
      <div className="mx-auto flex w-full max-w-[1440px] flex-col gap-4 px-4 py-6 sm:px-6 lg:px-8">
        <Skeleton className="h-10 w-64" />
        <div className="grid gap-4 lg:grid-cols-[400px_1fr]">
          <Skeleton className="h-96 w-full" />
          <Skeleton className="h-96 w-full" />
        </div>
      </div>
    );
  }

  if (evaluation) {
    return (
      <div className="mx-auto w-full max-w-[1440px] px-4 py-6 sm:px-6 lg:px-8">
        <EvaluationReport
          evaluation={evaluation}
          onReset={() => resetInterviewWithScenario(activeScenario)}
        />
      </div>
    );
  }

  const readyToHighlightFinish =
    serverTurnsCount >= 3 || shouldWrapUp;
  const tensionTone =
    emotionLevel === "high"
      ? "critical"
      : emotionLevel === "medium"
        ? "warning"
        : "positive";
  const tensionLabel =
    emotionLevel === "high" ? "Alta" : emotionLevel === "medium" ? "Media" : "Calma";
  const emotionalLoad =
    highTensionStreak >= 2
      ? { label: "Sobrecarga", tone: "critical" as const }
      : emotionLevel === "high"
        ? { label: "Elevada", tone: "warning" as const }
        : { label: "Estable", tone: "positive" as const };

  const orbState: OrbState = isSpeaking
    ? "speaking"
    : isListening
      ? "listening"
      : isSendingTurn || isEvaluating
        ? "thinking"
        : "idle";

  const sidebarProps = {
    entities,
    scenarios: entityScenarios,
    activeScenario,
    selectedEntityId,
    selectedScenarioId,
    serverName,
    onEntityChange: handleEntityChange,
    onScenarioChange: handleScenarioChange,
    onServerNameChange: setServerName,
  };

  return (
    <div className="flex w-full flex-col lg:h-[calc(100dvh-4.0625rem)] lg:flex-row">
      {/* Columna izquierda: se esconde con animación suave (escritorio) */}
      <motion.aside
        id="booth-sidebar"
        aria-label="Configuración y contexto del caso"
        initial={false}
        animate={{ width: isSidebarOpen ? SIDEBAR_WIDTH : 0 }}
        transition={{ duration: 0.24, ease: [0.2, 0, 0, 1] }}
        className="hidden shrink-0 overflow-hidden border-r border-line bg-surface lg:block"
      >
        <div
          className="h-full overflow-y-auto p-5"
          style={{ width: SIDEBAR_WIDTH }}
          inert={!isSidebarOpen}
        >
          <BoothSidebar {...sidebarProps} />
        </div>
      </motion.aside>

      {/* Drawer móvil */}
      <AnimatePresence>
        {isMobileDrawerOpen ? (
          <motion.div
            className="fixed inset-0 z-50 lg:hidden"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.24, ease: [0.2, 0, 0, 1] }}
          >
            <div
              className="absolute inset-0 bg-ink/40"
              onClick={() => setIsMobileDrawerOpen(false)}
              aria-hidden="true"
            />
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-label="Configuración y contexto del caso"
              initial={{ x: "-100%" }}
              animate={{ x: 0 }}
              exit={{ x: "-100%" }}
              transition={{ duration: 0.24, ease: [0.2, 0, 0, 1] }}
              className="relative h-full w-[min(92vw,400px)] overflow-y-auto bg-surface p-5 shadow-pop"
            >
              <BoothSidebar
                {...sidebarProps}
                onClose={() => setIsMobileDrawerOpen(false)}
              />
            </motion.div>
          </motion.div>
        ) : null}
      </AnimatePresence>

      {/* Columna derecha: cabina conversacional */}
      <section
        aria-label="Cabina conversacional"
        className="flex min-w-0 flex-1 flex-col bg-canvas"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line bg-surface px-4 py-3 sm:px-6">
          <div className="flex flex-wrap items-center gap-3">
            <IconButton
              label={
                isDesktop
                  ? isSidebarOpen
                    ? "Ocultar contexto del caso"
                    : "Mostrar contexto del caso"
                  : "Abrir configuración y contexto del caso"
              }
              aria-expanded={isDesktop ? isSidebarOpen : isMobileDrawerOpen}
              aria-controls="booth-sidebar"
              icon={
                isDesktop ? (
                  isSidebarOpen ? (
                    <ArrowLeftIcon className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <ArrowRightIcon className="h-4 w-4" aria-hidden="true" />
                  )
                ) : (
                  <ColumnsIcon className="h-4 w-4" aria-hidden="true" />
                )
              }
              onClick={() => {
                if (isDesktop) {
                  setIsSidebarOpen((open) => !open);
                } else {
                  setIsMobileDrawerOpen(true);
                }
              }}
            />
            <LessonProgress
              current={serverTurnsCount}
              total={MAX_SERVER_TURNS}
              label="Turnos del servidor"
            />
            <Badge tone={tensionTone}>Tensión: {tensionLabel}</Badge>
            <Badge tone={emotionalLoad.tone}>
              Carga emocional: {emotionalLoad.label}
            </Badge>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              onClick={handleOpenPausePanel}
              aria-expanded={showPausePanel}
              leadingIcon={<PauseIcon className="h-3.5 w-3.5" aria-hidden="true" />}
            >
              Necesito pausa / Relevo
            </Button>

            <Button
              variant={conversationalMode ? "interactive" : "secondary"}
              size="sm"
              disabled={!speechSupported || serverTurnsCount >= MAX_SERVER_TURNS}
              onClick={toggleConversationalMode}
              aria-pressed={conversationalMode}
              title={
                speechSupported
                  ? "Alterna voz del ciudadano y micrófono automático sin eco"
                  : "Modo conversacional por voz disponible en Chrome/Edge HTTPS"
              }
              leadingIcon={
                <RadiobuttonIcon className="h-3.5 w-3.5" aria-hidden="true" />
              }
            >
              {conversationalMode ? "Conversacional activo" : "Modo conversacional"}
            </Button>

            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                if (ttsEnabled) cancelSpeech();
                setTtsEnabled((value) => !value);
              }}
              aria-pressed={ttsEnabled}
              aria-label={
                ttsEnabled
                  ? "Desactivar lectura en voz alta"
                  : "Activar lectura en voz alta"
              }
              leadingIcon={
                ttsEnabled ? (
                  <SpeakerLoudIcon className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <SpeakerOffIcon className="h-3.5 w-3.5" aria-hidden="true" />
                )
              }
            >
              {ttsEnabled ? "Voz activa" : "Silencio"}
            </Button>

            <Button
              variant={readyToHighlightFinish ? "accent" : "primary"}
              size="sm"
              disabled={serverTurnsCount === 0 || isEvaluating}
              onClick={handleEvaluate}
              loading={isEvaluating}
              leadingIcon={
                <CheckCircledIcon className="h-3.5 w-3.5" aria-hidden="true" />
              }
            >
              Finalizar y Evaluar
            </Button>
          </div>
        </div>

        {showPausePanel ? (
          <EmotionalPausePanel
            emotionLevel={emotionLevel}
            onClose={() => setShowPausePanel(false)}
            onResumeCalm={handleResumeCalm}
            onRequestHandoff={handleRequestHandoff}
          />
        ) : null}

        {/* Orbe de partículas: estado del agente */}
        <div className="flex flex-col items-center gap-1 px-4 pt-4">
          <ParticleOrb state={orbState} size={120} />
          <p aria-live="polite" className="text-center text-xs font-medium text-muted">
            {voiceStatusMessage ?? ORB_STATUS[orbState]}
          </p>
        </div>

        <div
          ref={chatLogRef}
          role="log"
          aria-live="polite"
          aria-relevant="additions text"
          aria-label="Transcripción de la práctica"
          className="flex-1 space-y-3 overflow-y-auto px-4 py-4 sm:px-6"
        >
          {transcript.map((turn, index) => {
            const actionMeta = getNonVerbalActionMeta(turn.nonVerbalAction);
            const isServer = turn.role === "server";

            return (
              <motion.div
                key={index}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.24, ease: [0.2, 0, 0, 1] }}
                className={cn("flex", isServer ? "justify-end" : "justify-start")}
              >
                <div
                  className={cn(
                    "max-w-[85%] rounded-md px-4 py-3 text-sm leading-relaxed shadow-card",
                    isServer
                      ? "bg-interactive text-on-color"
                      : "border border-line bg-surface text-ink",
                  )}
                >
                  <p
                    className={cn(
                      "mb-1 text-[11px] font-semibold uppercase tracking-[0.12em]",
                      isServer ? "text-on-color/75" : "text-muted",
                    )}
                  >
                    {isServer ? "Tú (Servidor)" : "Ciudadano"}
                  </p>
                  <p>{turn.text}</p>
                  {isServer && (actionMeta || turn.emotionalPauseUsed) ? (
                    <div className="mt-2 flex flex-wrap gap-1.5 border-t border-on-color/20 pt-2 text-[11px]">
                      {actionMeta ? (
                        <span
                          className={cn(
                            "rounded-full px-2 py-0.5 font-medium",
                            actionMeta.valence === "negative"
                              ? "bg-critical-bg text-critical"
                              : "bg-on-color/15 text-on-color",
                          )}
                        >
                          Acción: {actionMeta.shortBadge}
                        </span>
                      ) : null}
                      {turn.emotionalPauseUsed ? (
                        <span className="rounded-full bg-warning-bg px-2 py-0.5 font-medium text-warning">
                          Pausa emocional aplicada
                        </span>
                      ) : null}
                    </div>
                  ) : null}
                </div>
              </motion.div>
            );
          })}

          {isSendingTurn ? (
            <div className="flex items-center gap-2 text-xs text-muted">
              <ReloadIcon className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              El ciudadano está respondiendo...
            </div>
          ) : null}
        </div>

        {errorMessage ? (
          <Alert tone="critical" role="alert" className="mx-4 mb-3 sm:mx-6">
            {errorMessage}
          </Alert>
        ) : null}

        <form
          onSubmit={handleSendTurn}
          className="border-t border-line bg-surface p-4 sm:px-6"
        >
          <div className="mb-3">
            <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted">
              Lenguaje no verbal / acción física del turno (opcional)
            </span>
            <div
              role="group"
              aria-label="Lenguaje no verbal y acción física del turno"
              className="mt-1.5 flex flex-wrap gap-1.5"
            >
              {TURN_SELECTOR_ACTIONS.map((action) => {
                const isSelected = selectedNonVerbal === action.id;
                const isNegative = action.valence === "negative";

                return (
                  <button
                    key={action.id}
                    type="button"
                    disabled={
                      serverTurnsCount >= MAX_SERVER_TURNS || isSendingTurn
                    }
                    aria-pressed={isSelected}
                    onClick={() =>
                      setSelectedNonVerbal((prev) =>
                        prev === action.id ? null : action.id
                      )
                    }
                    className={cn(
                      "min-h-9 rounded-full border px-3 text-xs font-medium transition-colors duration-150 ease-confia",
                      "disabled:cursor-not-allowed disabled:opacity-50",
                      isSelected
                        ? isNegative
                          ? "border-critical bg-critical-bg text-critical"
                          : "border-interactive bg-interactive text-on-color"
                        : isNegative
                          ? "border-critical-border bg-surface text-critical hover:bg-critical-bg"
                          : "border-line bg-surface text-muted hover:border-interactive hover:text-ink",
                    )}
                  >
                    {action.label}
                  </button>
                );
              })}
              {pendingEmotionalPause ? (
                <span className="inline-flex min-h-9 items-center rounded-full border border-warning-border bg-warning-bg px-3 text-xs font-semibold text-warning">
                  Pausa emocional activa para este turno
                </span>
              ) : null}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <IconButton
              label={isListening ? "Detener escucha" : "Hablar"}
              aria-pressed={isListening}
              disabled={
                !speechSupported ||
                serverTurnsCount >= MAX_SERVER_TURNS ||
                isSendingTurn
              }
              onClick={toggleVoiceInput}
              variant="surface"
              icon={
                isListening ? (
                  <MicOffIcon className="h-4 w-4 text-primary" />
                ) : (
                  <MicIcon className="h-4 w-4" />
                )
              }
              className={cn(isListening && "border-primary text-primary")}
            />
            <label htmlFor="server-turn" className="sr-only">
              Tu respuesta al ciudadano
            </label>
            <input
              id="server-turn"
              type="text"
              value={inputText}
              onChange={(event) => setInputText(event.target.value)}
              disabled={serverTurnsCount >= MAX_SERVER_TURNS || isSendingTurn}
              placeholder={
                serverTurnsCount >= MAX_SERVER_TURNS
                  ? "Alcanzaste el máximo de turnos. Finaliza y evalúa."
                  : "Escribe tu respuesta o usa el micrófono"
              }
              className={controlClasses}
            />
            <Button
              type="submit"
              variant="primary"
              disabled={
                serverTurnsCount >= MAX_SERVER_TURNS ||
                isSendingTurn ||
                inputText.trim().length === 0
              }
              leadingIcon={
                <PaperPlaneIcon className="h-3.5 w-3.5" aria-hidden="true" />
              }
            >
              Enviar
            </Button>
          </div>
        </form>
      </section>
    </div>
  );
}
