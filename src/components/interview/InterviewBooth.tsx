"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { motion } from "motion/react";
import {
  CheckCircle2,
  HelpCircle,
  Loader2,
  Mic,
  MoreHorizontal,
  Pause,
  Send,
  SlidersHorizontal,
  Square,
  Video,
  VideoOff,
  Volume2,
  VolumeX,
} from "lucide-react";
import { announcePracticeCompleted } from "@/components/auth/practice-event";
import { LeaderboardModal } from "@/components/auth/LeaderboardModal";
import { PersonalProgressPanel } from "@/components/auth/PersonalProgressPanel";
import { useSession } from "@/components/auth/use-session";
import {
  BoothPresenceDock,
  DesktopCameraPanel,
  DesktopOrbPanel,
} from "@/components/interview/BoothPresenceDock";
import { BoothSidebar } from "@/components/interview/BoothSidebar";
import { EmotionalPausePanel } from "@/components/interview/EmotionalPausePanel";
import { EvaluationReport } from "@/components/interview/EvaluationReport";
import { LessonProgress } from "@/components/interview/LessonProgress";
import { OnboardingIntro } from "@/components/interview/OnboardingIntro";
import type {
  OrbFeedbackTone,
  OrbState,
} from "@/components/interview/ParticleOrb";
import { useLiveCamera } from "@/components/interview/useLiveCamera";
import {
  useVoiceBooth,
  type SpeakCitizenOptions,
} from "@/components/interview/useVoiceBooth";
import {
  Alert,
  Badge,
  Button,
  CollapsiblePanel,
  IconButton,
  Skeleton,
} from "@/components/ui";
import { cn } from "@/lib/cn";
import {
  getNonVerbalActionMeta,
  RESPECTFUL_HANDOFF_SCRIPT,
} from "@/lib/non-verbal";
import {
  buildEntityRoadmap,
  computeSessionPoints,
  findNextScenarioInRoadmap,
  mergeScenarioProgressEntry,
} from "@/lib/roadmap";
import {
  MAX_SERVER_TURNS,
  type ChatResponse,
  type CitizenReview,
  type Entity,
  type EvaluateResponse,
  type NonVerbalAction,
  type RoadmapSummary,
  type Scenario,
  type ScenarioProgressEntry,
  type TranscriptTurn,
} from "@/lib/schemas";
import { PASSING_SCORE } from "@/lib/scoring";
import { useIsDesktop } from "@/lib/use-is-desktop";

const SIDEBAR_WIDTH = 340;

const ORB_STATUS: Record<OrbState, string> = {
  idle: "Toca Conversar y responde como en ventanilla",
  listening: "Te escucho… habla con naturalidad",
  thinking: "El ciudadano está respondiendo…",
  speaking: "El ciudadano está hablando",
};

export function InterviewBooth() {
  const { user } = useSession();
  const isDesktop = useIsDesktop();

  const [entities, setEntities] = useState<Entity[]>([]);
  const [scenarios, setScenarios] = useState<Scenario[]>([]);
  const [selectedEntityId, setSelectedEntityId] = useState<string>("");
  const [selectedScenarioId, setSelectedScenarioId] = useState<string>("");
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
  const [closureState, setClosureState] = useState<CitizenReview | null>(null);

  const [pendingNonVerbal, setPendingNonVerbal] =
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

  const [isSidebarOpen, setIsSidebarOpen] = useState<boolean>(false);
  const [isMobileDrawerOpen, setIsMobileDrawerOpen] = useState<boolean>(false);
  const [isOnboardingOpen, setIsOnboardingOpen] = useState<boolean>(false);
  const [isLeaderboardOpen, setIsLeaderboardOpen] = useState<boolean>(false);
  const [isToolsMenuOpen, setIsToolsMenuOpen] = useState<boolean>(false);
  const [handsFreeActive, setHandsFreeActive] = useState<boolean>(false);
  const [roadmapEntries, setRoadmapEntries] = useState<ScenarioProgressEntry[]>([]);
  const [roadmapPoints, setRoadmapPoints] = useState<number>(0);
  const [turnFeedback, setTurnFeedback] = useState<{
    tone: OrbFeedbackTone;
    cue: string | null;
  }>({ tone: "neutral", cue: null });

  const chatLogRef = useRef<HTMLDivElement | null>(null);
  const toolsMenuRef = useRef<HTMLDivElement | null>(null);
  const transcriptRef = useRef<TranscriptTurn[]>([]);
  const selectedEntityIdRef = useRef<string>("");
  const selectedScenarioIdRef = useRef<string>("");
  const isSendingTurnRef = useRef<boolean>(false);
  const isEvaluatingRef = useRef<boolean>(false);
  const showPausePanelRef = useRef<boolean>(false);
  const handsFreeActiveRef = useRef<boolean>(false);
  const handsFreeTimerRef = useRef<number | null>(null);
  const autoEvalTimerRef = useRef<number | null>(null);
  const closureStateRef = useRef<CitizenReview | null>(null);
  const ttsEnabledRef = useRef<boolean>(true);
  const pendingNonVerbalRef = useRef<NonVerbalAction | null>(null);
  const pendingPauseRef = useRef<boolean>(false);
  const activeScenarioPersonaRef = useRef<string | undefined>(undefined);

  transcriptRef.current = transcript;
  selectedEntityIdRef.current = selectedEntityId;
  selectedScenarioIdRef.current = selectedScenarioId;
  isSendingTurnRef.current = isSendingTurn;
  isEvaluatingRef.current = isEvaluating;
  showPausePanelRef.current = showPausePanel;
  handsFreeActiveRef.current = handsFreeActive;
  closureStateRef.current = closureState;
  ttsEnabledRef.current = ttsEnabled;
  pendingNonVerbalRef.current = pendingNonVerbal;
  pendingPauseRef.current = pendingEmotionalPause;

  const serverTurnsCount = useMemo(
    () => transcript.filter((t) => t.role === "server").length,
    [transcript]
  );

  const camera = useLiveCamera({
    paused: isSendingTurn || isEvaluating || Boolean(evaluation),
  });
  const getFreshObservationRef = useRef(camera.getFreshObservation);
  getFreshObservationRef.current = camera.getFreshObservation;
  const isCameraOnRef = useRef(camera.isCameraOn);
  isCameraOnRef.current = camera.isCameraOn;

  const speakRef = useRef<
    (
      text: string,
      onDone?: () => void,
      options?: SpeakCitizenOptions
    ) => void
  >(() => {});
  const startListeningRef = useRef<() => Promise<void>>(async () => {});
  // AGENTS §4.7: el envío de un turno (formulario o dictado) corta la locución.
  const cancelSpeechRef = useRef<() => void>(() => {});
  const handleEvaluateRef = useRef<
    (override?: {
      transcript?: TranscriptTurn[];
      citizenReview?: CitizenReview | null;
    }) => Promise<void>
  >(async () => {});

  const clearAutoEvalTimer = useCallback(() => {
    if (autoEvalTimerRef.current !== null && typeof window !== "undefined") {
      window.clearTimeout(autoEvalTimerRef.current);
      autoEvalTimerRef.current = null;
    }
  }, []);

  const clearHandsFreeTimer = useCallback(() => {
    if (handsFreeTimerRef.current !== null && typeof window !== "undefined") {
      window.clearTimeout(handsFreeTimerRef.current);
      handsFreeTimerRef.current = null;
    }
  }, []);

  const stopHandsFree = useCallback(() => {
    clearHandsFreeTimer();
    handsFreeActiveRef.current = false;
    setHandsFreeActive(false);
  }, [clearHandsFreeTimer]);

  const submitServerTurn = useCallback(async (rawText: string) => {
    const trimmed = rawText.trim();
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
      currentServerTurns >= MAX_SERVER_TURNS ||
      closureStateRef.current !== null
    ) {
      return;
    }

    setErrorMessage(null);
    setIsSendingTurn(true);
    setInputText("");
    cancelSpeechRef.current();

    let resolvedAction = pendingNonVerbalRef.current;
    let resolvedVisualCue: string | undefined;

    if (isCameraOnRef.current) {
      const gesture = await Promise.race([
        getFreshObservationRef.current(12_000),
        new Promise<null>((resolve) => setTimeout(() => resolve(null), 3500)),
      ]);
      if (gesture) {
        if (!resolvedAction && gesture.nonVerbalAction) {
          resolvedAction = gesture.nonVerbalAction;
        }
        const cueParts = [gesture.observation, gesture.visualContext]
          .map((part) => part.trim())
          .filter((part) => part.length > 0);
        if (cueParts.length > 0) {
          resolvedVisualCue = cueParts.join(" · ").slice(0, 220);
        }
      }
    }

    const serverTurn: TranscriptTurn = {
      role: "server",
      text: trimmed,
      ...(resolvedAction ? { nonVerbalAction: resolvedAction } : {}),
      ...(pendingPauseRef.current ? { emotionalPauseUsed: true } : {}),
      ...(resolvedVisualCue ? { visualCue: resolvedVisualCue } : {}),
    };

    const updatedTranscript: TranscriptTurn[] = [
      ...currentTranscript,
      serverTurn,
    ];
    const updatedServerTurns = currentServerTurns + 1;
    setTranscript(updatedTranscript);
    setPendingNonVerbal(null);
    setPendingEmotionalPause(false);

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
      const nextTranscript: TranscriptTurn[] = [
        ...updatedTranscript,
        { role: "citizen", text: data.reply },
      ];
      setTranscript(nextTranscript);
      setEmotionLevel(data.emotionLevel);
      setHighTensionStreak((prev) =>
        data.emotionLevel === "high" ? prev + 1 : 0
      );
      setShouldWrapUp(data.shouldWrapUp);

      let nextTone: OrbFeedbackTone = "partial";
      if (data.turnQuality) {
        nextTone = data.turnQuality;
      } else if (data.emotionLevel === "low") {
        nextTone = "assertive";
      } else if (data.emotionLevel === "high") {
        nextTone = "friction";
      }
      setTurnFeedback({
        tone: nextTone,
        cue: data.turnCue ?? null,
      });

      const isClosedByAgent =
        data.shouldWrapUp || updatedServerTurns >= MAX_SERVER_TURNS;

      if (isClosedByAgent) {
        stopHandsFree();
        const outcome: CitizenReview["outcome"] =
          data.closureReason ??
          (updatedServerTurns >= MAX_SERVER_TURNS
            ? "max_turns"
            : data.emotionLevel === "high"
              ? "abandoned"
              : "resolved");
        const fallbackComments: Record<CitizenReview["outcome"], string> = {
          abandoned:
            "El ciudadano desistió de la atención por el trato recibido en ventanilla.",
          resolved:
            "El ciudadano quedó satisfecho con la solución clara y respetuosa.",
          max_turns:
            "La conversación alcanzó el tope máximo de 10 iteraciones.",
        };
        const resolvedClosure: CitizenReview = {
          outcome,
          comment:
            data.citizenReview && data.citizenReview.trim().length >= 5
              ? data.citizenReview.trim()
              : fallbackComments[outcome],
        };
        closureStateRef.current = resolvedClosure;
        setClosureState(resolvedClosure);

        let triggeredAutoEval = false;
        const triggerAutoEval = () => {
          if (triggeredAutoEval || isEvaluatingRef.current) return;
          triggeredAutoEval = true;
          clearAutoEvalTimer();
          void handleEvaluateRef.current({
            transcript: nextTranscript,
            citizenReview: resolvedClosure,
          });
        };

        if (ttsEnabledRef.current) {
          if (typeof window !== "undefined") {
            clearAutoEvalTimer();
            autoEvalTimerRef.current = window.setTimeout(triggerAutoEval, 12_000);
          }
          speakRef.current(data.reply, triggerAutoEval, {
            citizenPersona: activeScenarioPersonaRef.current,
            emotionLevel: data.emotionLevel,
          });
        } else if (typeof window !== "undefined") {
          clearAutoEvalTimer();
          autoEvalTimerRef.current = window.setTimeout(triggerAutoEval, 1_400);
        }
        return;
      }

      const canContinueHandsFree =
        handsFreeActiveRef.current &&
        updatedServerTurns < MAX_SERVER_TURNS &&
        !data.shouldWrapUp &&
        !showPausePanelRef.current &&
        !isEvaluatingRef.current;

      if (!canContinueHandsFree && handsFreeActiveRef.current) {
        stopHandsFree();
      }

      speakRef.current(
        data.reply,
        () => {
          if (
            handsFreeActiveRef.current &&
            updatedServerTurns < MAX_SERVER_TURNS &&
            !data.shouldWrapUp &&
            !showPausePanelRef.current &&
            !isEvaluatingRef.current
          ) {
            clearHandsFreeTimer();
            handsFreeTimerRef.current = window.setTimeout(() => {
              if (handsFreeActiveRef.current && !showPausePanelRef.current) {
                void startListeningRef.current();
              }
            }, 380);
          }
        },
        {
          citizenPersona: activeScenarioPersonaRef.current,
          emotionLevel: data.emotionLevel,
        }
      );
    } catch {
      stopHandsFree();
      setErrorMessage("No fue posible recibir la respuesta del ciudadano.");
    } finally {
      setIsSendingTurn(false);
    }
  }, [clearAutoEvalTimer, clearHandsFreeTimer, stopHandsFree]);

  const voice = useVoiceBooth({
    ttsEnabled,
    autoStopOnSilence: true,
    onInterimText: (text) => setInputText(text),
    onTranscriptReady: (text) => {
      void submitServerTurn(text);
    },
    onSilenceNoSpeech: () => {
      stopHandsFree();
    },
  });

  speakRef.current = (
    text: string,
    onDone?: () => void,
    options?: SpeakCitizenOptions
  ) => voice.speakText(text, onDone, options);
  startListeningRef.current = voice.startListening;
  cancelSpeechRef.current = voice.cancelSpeech;

  useEffect(() => {
    return () => {
      clearHandsFreeTimer();
      clearAutoEvalTimer();
    };
  }, [clearAutoEvalTimer, clearHandsFreeTimer]);

  useEffect(() => {
    if (!isToolsMenuOpen) return;

    const handlePointerDown = (event: PointerEvent) => {
      if (
        toolsMenuRef.current &&
        !toolsMenuRef.current.contains(event.target as Node)
      ) {
        setIsToolsMenuOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsToolsMenuOpen(false);
      }
    };

    document.addEventListener("pointerdown", handlePointerDown);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isToolsMenuOpen]);

  const refreshRoadmap = useCallback(async () => {
    try {
      const res = await fetch("/api/roadmap", { cache: "no-store" });
      if (!res.ok) return null;
      const summary = (await res.json()) as RoadmapSummary;
      setRoadmapEntries(summary.entries);
      setRoadmapPoints(summary.totalPoints);
      return summary;
    } catch {
      return null;
    }
  }, []);

  useEffect(() => {
    let active = true;
    async function loadCatalog() {
      try {
        const [entitiesRes, roadmapRes] = await Promise.all([
          fetch("/api/entities", { cache: "no-store" }),
          fetch("/api/roadmap", { cache: "no-store" }).catch(() => null),
        ]);
        if (!entitiesRes.ok) throw new Error("No se pudieron cargar las entidades.");
        const data = (await entitiesRes.json()) as {
          entities: Entity[];
          scenarios: Scenario[];
        };
        const roadmapSummary = roadmapRes?.ok
          ? ((await roadmapRes.json()) as RoadmapSummary)
          : null;
        if (!active) return;

        setEntities(data.entities);
        setScenarios(data.scenarios);
        if (roadmapSummary) {
          setRoadmapEntries(roadmapSummary.entries);
          setRoadmapPoints(roadmapSummary.totalPoints);
        }

        const entryMap = new Map(
          (roadmapSummary?.entries ?? []).map((entry) => [entry.scenarioId, entry])
        );

        const requestedScenarioId = new URLSearchParams(
          window.location.search
        ).get("scenario");
        const requestedScenario =
          data.scenarios.find((s) => s.id === requestedScenarioId) ?? null;
        const initialEntityId =
          requestedScenario?.entityId ?? data.entities[0]?.id;

        if (initialEntityId) {
          setSelectedEntityId(initialEntityId);
          const initialEntityScenarios = data.scenarios.filter(
            (s) => s.entityId === initialEntityId
          );
          const initialRoadmap = buildEntityRoadmap(initialEntityScenarios, entryMap);
          const activeFromRoadmap =
            initialEntityScenarios.find(
              (s) => s.id === initialRoadmap.activeScenarioId
            ) ?? null;
          const initialScenario =
            requestedScenario ?? activeFromRoadmap ?? initialEntityScenarios[0] ?? null;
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

  useEffect(() => {
    void refreshRoadmap();
  }, [refreshRoadmap, user?.id]);

  const entityScenarios = useMemo(
    () => scenarios.filter((s) => s.entityId === selectedEntityId),
    [scenarios, selectedEntityId]
  );

  const entriesByScenario = useMemo(
    () => new Map(roadmapEntries.map((entry) => [entry.scenarioId, entry])),
    [roadmapEntries]
  );

  const entityRoadmap = useMemo(
    () => buildEntityRoadmap(entityScenarios, entriesByScenario),
    [entityScenarios, entriesByScenario]
  );

  const activeScenario = useMemo(
    () => entityScenarios.find((s) => s.id === selectedScenarioId) ?? null,
    [entityScenarios, selectedScenarioId]
  );
  activeScenarioPersonaRef.current = activeScenario?.citizenPersona;

  const activeEntityName = useMemo(
    () => entities.find((e) => e.id === selectedEntityId)?.name ?? null,
    [entities, selectedEntityId]
  );

  const activeLevelItem = useMemo(
    () =>
      entityRoadmap.levels.find((item) => item.scenario.id === selectedScenarioId) ??
      null,
    [entityRoadmap.levels, selectedScenarioId]
  );

  useEffect(() => {
    const log = chatLogRef.current;
    if (!log) return;
    log.scrollTo({ top: log.scrollHeight, behavior: "smooth" });
  }, [transcript, isSendingTurn]);

  // Atajos de teclado (§12.7): Espacio abre/cierra micrófono cuando no escribes; Esc cancela.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        if (voice.isListening) voice.cancelListening();
        if (voice.isSpeaking) voice.cancelSpeech();
        return;
      }

      if (event.code !== "Space") return;
      const target = event.target as HTMLElement | null;
      const isEditable =
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        target instanceof HTMLSelectElement ||
        target instanceof HTMLButtonElement ||
        target?.isContentEditable;
      if (isEditable || evaluation || isOnboardingOpen || showPausePanel || isLeaderboardOpen) return;

      event.preventDefault();
      if (voice.isListening) {
        voice.stopListening();
      } else if (
        voice.voiceSupported &&
        serverTurnsCount < MAX_SERVER_TURNS &&
        closureState === null &&
        !isSendingTurn
      ) {
        void voice.startListening();
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [closureState, evaluation, isLeaderboardOpen, isOnboardingOpen, isSendingTurn, serverTurnsCount, showPausePanel, voice]);

  function resetInterviewWithScenario(scenario: Scenario | null) {
    clearAutoEvalTimer();
    stopHandsFree();
    voice.cancelSpeech();
    voice.cancelListening();
    voice.clearVoiceError();
    camera.resetCameraSession();
    setEvaluation(null);
    setErrorMessage(null);
    setShouldWrapUp(false);
    closureStateRef.current = null;
    setClosureState(null);
    setEmotionLevel("medium");
    setHighTensionStreak(0);
    setPendingNonVerbal(null);
    setPendingEmotionalPause(false);
    setShowPausePanel(false);
    setTurnFeedback({ tone: "neutral", cue: null });
    setInputText("");
    setTranscript(
      scenario ? [{ role: "citizen", text: scenario.initialMessage }] : []
    );
  }

  function handleEntityChange(newEntityId: string) {
    setSelectedEntityId(newEntityId);
    const nextEntityScenarios = scenarios.filter((s) => s.entityId === newEntityId);
    const nextRoadmap = buildEntityRoadmap(nextEntityScenarios, entriesByScenario);
    const activeScenarioForEntity =
      nextEntityScenarios.find((s) => s.id === nextRoadmap.activeScenarioId) ??
      nextEntityScenarios[0] ??
      null;
    setSelectedScenarioId(activeScenarioForEntity?.id ?? "");
    resetInterviewWithScenario(activeScenarioForEntity);
  }

  function handleScenarioChange(newScenarioId: string) {
    const level = entityRoadmap.levels.find(
      (item) => item.scenario.id === newScenarioId
    );
    if (level && level.status !== "active") {
      return;
    }
    setSelectedScenarioId(newScenarioId);
    const found =
      entityScenarios.find((s) => s.id === newScenarioId) ?? null;
    resetInterviewWithScenario(found);
  }

  async function handleSendTurn(e: React.FormEvent) {
    e.preventDefault();
    stopHandsFree();
    if (voice.isListening) voice.stopListening();
    await submitServerTurn(inputText);
  }

  function handleMicToggle() {
    if (handsFreeActive || voice.isListening) {
      stopHandsFree();
      voice.cancelListening();
      voice.cancelSpeech();
      return;
    }
    handsFreeActiveRef.current = true;
    setHandsFreeActive(true);
    void voice.startListening();
  }

  function handleOpenPausePanel() {
    stopHandsFree();
    voice.cancelSpeech();
    voice.cancelListening();
    voice.setVoiceStatusMessage("Práctica pausada para regulación emocional.");
    setShowPausePanel(true);
  }

  function handleResumeCalm() {
    setShowPausePanel(false);
    setPendingNonVerbal("calm_tone_offer_seat");
    setPendingEmotionalPause(true);
    voice.setVoiceStatusMessage(
      "Regulación aplicada: se registrará la pausa emocional en tu siguiente turno."
    );
  }

  function handleRequestHandoff() {
    setShowPausePanel(false);
    setPendingNonVerbal("respectful_handoff_pause");
    setPendingEmotionalPause(true);
    setInputText(RESPECTFUL_HANDOFF_SCRIPT);
    voice.setVoiceStatusMessage(
      "Guion de relevo cargado. Puedes ajustarlo y enviarlo."
    );
  }

  async function handleEvaluate(override?: {
    transcript?: TranscriptTurn[];
    citizenReview?: CitizenReview | null;
  }) {
    const effectiveTranscript = override?.transcript ?? transcript;
    const effectiveServerTurns = effectiveTranscript.filter(
      (t) => t.role === "server"
    ).length;
    const effectiveReview =
      override?.citizenReview !== undefined
        ? override.citizenReview
        : closureState;

    if (
      effectiveServerTurns === 0 ||
      !selectedEntityId ||
      !selectedScenarioId ||
      isEvaluatingRef.current
    ) {
      return;
    }

    clearAutoEvalTimer();
    stopHandsFree();
    voice.cancelSpeech();
    voice.cancelListening();
    setShowPausePanel(false);
    isEvaluatingRef.current = true;
    setIsEvaluating(true);
    setErrorMessage(null);

    try {
      if (camera.isCameraOn && camera.samplesCount === 0) {
        await Promise.race([
          getFreshObservationRef.current(60_000),
          new Promise<null>((resolve) => setTimeout(() => resolve(null), 1500)),
        ]);
      }

      const res = await fetch("/api/evaluate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          entityId: selectedEntityId,
          scenarioId: selectedScenarioId,
          serverName: serverName.trim() || "Servidor Público",
          transcript: effectiveTranscript,
          cameraSummary: camera.getCameraSummary(),
          ...(effectiveReview ? { citizenReview: effectiveReview } : {}),
        }),
      });

      if (!res.ok) {
        if (res.status === 400) {
          const err = (await res.json().catch(() => null)) as {
            error?: string;
            issues?: { fieldErrors?: Record<string, string[]> };
          } | null;
          throw new Error(
            err?.issues?.fieldErrors?.serverName?.[0] ??
              err?.error ??
              "Revisa los datos de la práctica."
          );
        }
        throw new Error("No fue posible evaluar la sesión.");
      }

      const result = (await res.json()) as EvaluateResponse;
      setRoadmapEntries((prev) =>
        mergeScenarioProgressEntry(prev, result.scenarioId, result.overallScore)
      );
      setRoadmapPoints((prev) => prev + computeSessionPoints(result.overallScore));
      setEvaluation(result);
      announcePracticeCompleted();
      void refreshRoadmap();
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : "Ocurrió un error al ejecutar el Evaluador de Confianza."
      );
    } finally {
      isEvaluatingRef.current = false;
      setIsEvaluating(false);
    }
  }
  handleEvaluateRef.current = handleEvaluate;

  if (isLoadingInitial) {
    return (
      <div className="mx-auto flex w-full max-w-4xl flex-1 flex-col gap-4 px-5 py-6">
        <Skeleton className="h-12 w-full rounded-full" />
        <Skeleton className="h-44 w-44 self-center rounded-full" />
        <Skeleton className="h-64 w-full rounded-md" />
      </div>
    );
  }

  if (evaluation) {
    const nextScenario = findNextScenarioInRoadmap(
      entityRoadmap,
      evaluation.scenarioId
    );
    const earnedPts = computeSessionPoints(evaluation.overallScore);
    const currentEntityIndex = entities.findIndex(
      (entity) => entity.id === selectedEntityId
    );
    const fallbackNextEntity =
      entities.length > 1
        ? entities[(currentEntityIndex + 1) % entities.length]
        : null;

    const handleContinueNext = () => {
      if (nextScenario) {
        setSelectedScenarioId(nextScenario.id);
        resetInterviewWithScenario(nextScenario);
        return;
      }
      if (entityRoadmap.allCompleted && fallbackNextEntity) {
        handleEntityChange(fallbackNextEntity.id);
        return;
      }
      resetInterviewWithScenario(activeScenario);
    };

    return (
      <>
        <PersonalProgressPanel />
        <div className="mx-auto w-full max-w-[1440px] px-5 py-8 sm:px-8">
          <EvaluationReport
            evaluation={evaluation}
            passingScore={PASSING_SCORE}
            pointsEarned={earnedPts}
            nextScenarioTitle={nextScenario?.title ?? null}
            allEntityLevelsCompleted={entityRoadmap.allCompleted}
            onContinueNext={handleContinueNext}
            onReset={() => resetInterviewWithScenario(activeScenario)}
          />
        </div>
      </>
    );
  }

  const isConversationClosed =
    serverTurnsCount >= MAX_SERVER_TURNS || closureState !== null;
  const readyToHighlightFinish =
    serverTurnsCount >= 3 || shouldWrapUp || isConversationClosed;
  const tensionTone =
    emotionLevel === "high"
      ? "critical"
      : emotionLevel === "medium"
        ? "warning"
        : "positive";
  const tensionLabel =
    emotionLevel === "high"
      ? "Alta"
      : emotionLevel === "medium"
        ? "Media"
        : "Calma";
  const emotionalLoad =
    highTensionStreak >= 2
      ? { label: "Sobrecarga", tone: "critical" as const }
      : emotionLevel === "high"
        ? { label: "Elevada", tone: "warning" as const }
        : { label: "Estable", tone: "positive" as const };

  const orbState: OrbState = voice.isSpeaking
    ? "speaking"
    : voice.isListening
      ? "listening"
      : isSendingTurn || isEvaluating || voice.isTranscribing
        ? "thinking"
        : "idle";

  const sidebarProps = {
    entities,
    activeEntityName,
    roadmap: entityRoadmap,
    activeScenario,
    selectedEntityId,
    selectedScenarioId,
    serverName,
    totalPoints: roadmapPoints,
    onEntityChange: handleEntityChange,
    onScenarioChange: handleScenarioChange,
    onServerNameChange: setServerName,
    onOpenLeaderboard: () => setIsLeaderboardOpen(true),
  };

  const viewportHeightClasses =
    "min-h-[540px] h-[calc(100dvh-3.5rem)] max-h-[calc(100dvh-3.5rem)] sm:h-[calc(100dvh-4rem)] sm:max-h-[calc(100dvh-4rem)]";

  const hasTypedText = inputText.trim().length > 0;
  const isConversarPrimary =
    handsFreeActive || voice.isListening || !hasTypedText;
  const levelLabel = activeLevelItem
    ? `Nivel ${activeLevelItem.levelNumber}/${entityRoadmap.totalCount}`
    : null;
  const emotionalLoadAlert =
    emotionalLoad.tone === "positive"
      ? null
      : { label: `Carga: ${emotionalLoad.label}`, tone: emotionalLoad.tone };

  const presenceProps = {
    orbState,
    feedbackTone: turnFeedback.tone,
    feedbackCue: turnFeedback.cue,
    handsFreeActive,
    isListening: voice.isListening,
    micLevel: voice.micLevel,
    statusText: voice.voiceStatusMessage ?? ORB_STATUS[orbState],
  };

  return (
    <div
      className={cn(
        "relative flex min-h-0 w-full flex-1 flex-col overflow-hidden lg:flex-row",
        viewportHeightClasses
      )}
    >
      <CollapsiblePanel
        id="booth-sidebar"
        label="Configuración y contexto del caso"
        isOpen={isSidebarOpen}
        isMobileOpen={isMobileDrawerOpen}
        onMobileClose={() => setIsMobileDrawerOpen(false)}
        width={SIDEBAR_WIDTH}
        mobileChildren={
          <BoothSidebar
            {...sidebarProps}
            onClose={() => setIsMobileDrawerOpen(false)}
          />
        }
      >
        <BoothSidebar
          {...sidebarProps}
          onClose={() => setIsSidebarOpen(false)}
        />
      </CollapsiblePanel>

      <section
        aria-label="Cabina conversacional"
        className="flex min-h-0 min-w-0 flex-1 flex-col"
      >
        <PersonalProgressPanel />

        {/* Barra superior de cabina sobre vidrio */}
        <div className="mx-auto w-full max-w-[1440px] shrink-0 px-3 pt-2 sm:px-6 sm:pt-3 lg:px-8">
          <div className="glass-surface relative z-20 flex items-center justify-between gap-2 rounded-2xl px-2.5 py-2 shadow-card sm:gap-3 sm:px-4">
          <div className="flex min-w-0 items-center gap-1.5 sm:gap-3">
            <Button
              variant="secondary"
              size="sm"
              className="min-w-0 shrink-0 px-3 sm:px-4"
              aria-expanded={isDesktop ? isSidebarOpen : isMobileDrawerOpen}
              aria-controls={
                isDesktop ? "booth-sidebar" : "booth-sidebar-dialog"
              }
              onClick={() => {
                if (isDesktop) setIsSidebarOpen((open) => !open);
                else setIsMobileDrawerOpen(true);
              }}
              leadingIcon={
                <SlidersHorizontal
                  className="h-3.5 w-3.5 shrink-0"
                  strokeWidth={1.5}
                  aria-hidden="true"
                />
              }
            >
              <span className="max-w-[96px] truncate sm:max-w-[135px] md:max-w-[180px] lg:max-w-[155px] xl:max-w-[200px]">
                {activeEntityName ?? "Configurar caso"}
              </span>
            </Button>

            <LessonProgress
              current={serverTurnsCount}
              total={MAX_SERVER_TURNS}
              label="Turnos del servidor"
            />

            <div
              className={cn(
                "hidden items-center gap-2",
                isSidebarOpen ? "2xl:flex" : "lg:flex"
              )}
            >
              {levelLabel ? (
                <span className="hidden xl:inline-flex">
                  <Badge tone="interactive">{levelLabel}</Badge>
                </span>
              ) : null}
              <Badge tone={tensionTone}>Tensión: {tensionLabel}</Badge>
              {emotionalLoadAlert ? (
                <Badge tone={emotionalLoadAlert.tone}>
                  {emotionalLoadAlert.label}
                </Badge>
              ) : null}
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <div className="hidden items-center gap-1.5 lg:flex">
              <IconButton
                label="¿Cómo funciona?"
                size="sm"
                variant="surface"
                onClick={() => setIsOnboardingOpen(true)}
                icon={
                  <HelpCircle
                    className="h-4 w-4"
                    strokeWidth={1.5}
                    aria-hidden="true"
                  />
                }
              />

              <Button
                variant="secondary"
                size="sm"
                aria-label="Pausa emocional"
                onClick={handleOpenPausePanel}
                aria-expanded={showPausePanel}
                leadingIcon={
                  <Pause className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                }
              >
                <span>Pausa</span>
              </Button>

              <Button
                variant="secondary"
                size="sm"
                aria-label={ttsEnabled ? "Silenciar voz" : "Activar voz"}
                aria-pressed={ttsEnabled}
                onClick={() => {
                  if (ttsEnabled) voice.cancelSpeech();
                  setTtsEnabled((v) => !v);
                }}
                leadingIcon={
                  ttsEnabled ? (
                    <Volume2 className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                  ) : (
                    <VolumeX className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                  )
                }
              >
                <span>{ttsEnabled ? "Voz" : "Silencio"}</span>
              </Button>
            </div>

            <Button
              variant={readyToHighlightFinish ? "accent" : "secondary"}
              size="sm"
              className="px-3 sm:px-4"
              aria-label="Finalizar y Evaluar"
              disabled={serverTurnsCount === 0 || isEvaluating}
              onClick={() => void handleEvaluate()}
              loading={isEvaluating}
              leadingIcon={
                <CheckCircle2
                  className="h-3.5 w-3.5"
                  strokeWidth={1.5}
                  aria-hidden="true"
                />
              }
            >
              <span className="sm:hidden">Evaluar</span>
              <span className="hidden sm:inline">Finalizar y Evaluar</span>
            </Button>

            <div ref={toolsMenuRef} className="relative lg:hidden">
              <IconButton
                label="Más opciones de cabina"
                size="sm"
                variant="surface"
                aria-expanded={isToolsMenuOpen}
                aria-haspopup="menu"
                onClick={() => setIsToolsMenuOpen((open) => !open)}
                icon={
                  <MoreHorizontal
                    className="h-4 w-4"
                    strokeWidth={1.5}
                    aria-hidden="true"
                  />
                }
              />

              {isToolsMenuOpen ? (
                <div
                  role="menu"
                  aria-label="Opciones de cabina"
                  className="absolute right-0 top-full z-30 mt-2 w-60 rounded-2xl border border-line bg-surface p-1.5 shadow-pop"
                >
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setIsToolsMenuOpen(false);
                      setIsOnboardingOpen(true);
                    }}
                    className="flex min-h-11 w-full items-center justify-start gap-2.5 rounded-xl px-3 text-left text-sm font-medium text-ink transition-colors hover:bg-surface-muted"
                  >
                    <HelpCircle className="h-4 w-4 shrink-0 text-interactive" strokeWidth={1.5} aria-hidden="true" />
                    <span>¿Cómo funciona?</span>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    disabled={!camera.cameraSupported}
                    onClick={() => {
                      setIsToolsMenuOpen(false);
                      void camera.toggleCamera();
                    }}
                    className="flex min-h-11 w-full items-center justify-between gap-2.5 rounded-xl px-3 text-left text-sm font-medium text-ink transition-colors hover:bg-surface-muted disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <span className="flex items-center gap-2.5">
                      {camera.isCameraOn ? (
                        <Video className="h-4 w-4 shrink-0 text-positive" strokeWidth={1.5} aria-hidden="true" />
                      ) : (
                        <VideoOff className="h-4 w-4 shrink-0 text-muted" strokeWidth={1.5} aria-hidden="true" />
                      )}
                      <span>
                        {camera.isCameraOn ? "Desactivar cámara" : "Activar cámara"}
                      </span>
                    </span>
                    {camera.isCameraOn ? (
                      <span
                        aria-hidden="true"
                        className="voice-pulse-dot h-2 w-2 rounded-full bg-positive"
                      />
                    ) : null}
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setIsToolsMenuOpen(false);
                      handleOpenPausePanel();
                    }}
                    className="flex min-h-11 w-full items-center justify-start gap-2.5 rounded-xl px-3 text-left text-sm font-medium text-ink transition-colors hover:bg-surface-muted"
                  >
                    <Pause className="h-4 w-4 shrink-0 text-warning" strokeWidth={1.5} aria-hidden="true" />
                    <span>Pausa emocional</span>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setIsToolsMenuOpen(false);
                      if (ttsEnabled) voice.cancelSpeech();
                      setTtsEnabled((v) => !v);
                    }}
                    className="flex min-h-11 w-full items-center justify-start gap-2.5 rounded-xl px-3 text-left text-sm font-medium text-ink transition-colors hover:bg-surface-muted"
                  >
                    {ttsEnabled ? (
                      <Volume2 className="h-4 w-4 shrink-0 text-primary" strokeWidth={1.5} aria-hidden="true" />
                    ) : (
                      <VolumeX className="h-4 w-4 shrink-0 text-muted" strokeWidth={1.5} aria-hidden="true" />
                    )}
                    <span>{ttsEnabled ? "Voz: Activa" : "Voz: Silenciada"}</span>
                  </button>
                </div>
              ) : null}
            </div>
          </div>
        </div>
        </div>

        {/* Escenario de 3 columnas en escritorio (Orbe | Chat | Cámara) o columna única fija en móvil */}
        <div
          className={cn(
            "mx-auto flex min-h-0 w-full max-w-[1440px] flex-1 flex-col gap-2 px-3 py-2 sm:px-6 sm:py-3 lg:flex-row lg:items-stretch lg:px-8 lg:py-3",
            isSidebarOpen ? "lg:gap-3" : "lg:gap-5"
          )}
        >
          <DesktopOrbPanel {...presenceProps} compact={isSidebarOpen} />

          <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-2 sm:gap-3">
            <BoothPresenceDock
              {...presenceProps}
              isDesktop={isDesktop}
              camera={camera}
              levelLabel={levelLabel}
              tensionLabel={tensionLabel}
              tensionTone={tensionTone}
              emotionalLoadAlert={emotionalLoadAlert}
            />

            {entityRoadmap.allCompleted ? (
              <Alert tone="positive" className="shrink-0">
                Completaste los {entityRoadmap.totalCount} niveles de{" "}
                {activeEntityName ?? "esta entidad"} con ≥ {PASSING_SCORE.toFixed(1)}/10. Abre el panel izquierdo para cambiar de entidad o practicar un caso nuevo.
              </Alert>
            ) : null}

            {/* Subtítulos del ciudadano y respuestas del servidor */}
            <div
              ref={chatLogRef}
              role="log"
              aria-live="polite"
              aria-relevant="additions text"
              aria-label="Transcripción de la práctica"
              className="min-h-0 flex-1 space-y-3 overflow-y-auto rounded-lg bg-surface/65 p-3.5 shadow-card backdrop-blur-sm sm:p-5"
            >
            {activeScenario ? (
              <div className="rounded-xl border border-line/70 bg-surface-muted/70 px-3.5 py-2.5">
                <p className="text-xs font-bold text-ink">
                  {activeScenario.title}
                </p>
                {activeScenario.citizenPersona ? (
                  <p className="mt-0.5 text-xs text-muted">
                    {activeScenario.citizenPersona}
                  </p>
                ) : null}
              </div>
            ) : null}
            {transcript.map((turn, index) => {
              const actionMeta = getNonVerbalActionMeta(turn.nonVerbalAction);
              const isServer = turn.role === "server";

              return (
                <motion.div
                  key={index}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.24, ease: [0.23, 1, 0.32, 1] }}
                  className={cn(
                    "flex",
                    isServer ? "justify-end" : "justify-start"
                  )}
                >
                  <div
                    className={cn(
                      "max-w-[85%] rounded-md px-4 py-3 text-sm leading-relaxed shadow-card",
                      isServer
                        ? "border border-line bg-surface text-ink"
                        : "citizen-mist-card"
                    )}
                  >
                    <div className="mb-1 flex items-center justify-between gap-2">
                      <p
                        className={cn(
                          "text-[11px] font-bold uppercase tracking-[0.1em]",
                          isServer ? "text-muted" : "text-primary-hover"
                        )}
                      >
                        {isServer ? "Tú (Servidor)" : "Ciudadano"}
                      </p>
                      {!isServer && ttsEnabled ? (
                        <button
                          type="button"
                          onClick={() =>
                            voice.speakText(turn.text, undefined, {
                              citizenPersona: activeScenario?.citizenPersona,
                              emotionLevel,
                            })
                          }
                          aria-label="Escuchar mensaje del ciudadano"
                          className="inline-flex min-h-9 items-center gap-1.5 rounded-full bg-surface/90 px-3 py-1.5 text-xs font-semibold text-primary-hover transition-colors hover:bg-primary-soft"
                        >
                          <Volume2 className="h-3 w-3" strokeWidth={1.6} aria-hidden="true" />
                          Escuchar
                        </button>
                      ) : null}
                    </div>
                    <p>{turn.text}</p>
                    {isServer && (actionMeta || turn.emotionalPauseUsed) ? (
                      <div className="mt-2 flex flex-wrap gap-1.5 border-t border-line pt-2 text-[11px]">
                        {actionMeta ? (
                          <span
                            className={cn(
                              "rounded-full px-2.5 py-0.5 font-semibold",
                              actionMeta.valence === "negative"
                                ? "bg-critical-bg text-critical"
                                : "bg-primary-soft text-primary-hover"
                            )}
                          >
                            {actionMeta.shortBadge}
                          </span>
                        ) : null}
                        {turn.emotionalPauseUsed ? (
                          <span className="rounded-full bg-accent-soft px-2.5 py-0.5 font-semibold text-warning">
                            Pausa aplicada
                          </span>
                        ) : null}
                      </div>
                    ) : null}
                  </div>
                </motion.div>
              );
            })}

            {isSendingTurn ? (
              <div className="flex items-center gap-2 text-xs font-medium text-muted">
                <Loader2
                  className="h-3.5 w-3.5 animate-spin text-primary"
                  strokeWidth={1.5}
                  aria-hidden="true"
                />
                El ciudadano está respondiendo…
              </div>
            ) : null}
          </div>

          {errorMessage || voice.voiceError || camera.cameraError ? (
            <Alert tone="critical" role="alert">
              {errorMessage ?? voice.voiceError ?? camera.cameraError}
            </Alert>
          ) : null}

          {closureState ? (
            <Alert
              tone={
                closureState.outcome === "abandoned"
                  ? "critical"
                  : closureState.outcome === "resolved"
                    ? "positive"
                    : "info"
              }
              title={
                closureState.outcome === "abandoned"
                  ? "El ciudadano desistió de la atención"
                  : closureState.outcome === "resolved"
                    ? "El ciudadano quedó satisfecho y cerró la atención"
                    : "Se completaron las 10 iteraciones de la práctica"
              }
            >
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <p>
                  “{closureState.comment}”{" "}
                  <span className="font-semibold">
                    {isEvaluating
                      ? "Generando calificación final…"
                      : "Evaluando tu atención automáticamente…"}
                  </span>
                </p>
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  className="shrink-0 self-start sm:self-center"
                  disabled={isEvaluating}
                  loading={isEvaluating}
                  onClick={() => void handleEvaluate()}
                >
                  Ver evaluación ahora
                </Button>
              </div>
            </Alert>
          ) : null}

          {/* Compositor voz-primero + teclado opcional */}
          <form
            onSubmit={handleSendTurn}
            className="glass-surface flex shrink-0 flex-col gap-2 rounded-xl p-2.5 shadow-raised sm:p-3"
          >
            {pendingEmotionalPause ? (
              <span className="self-start rounded-full bg-accent-soft px-3 py-0.5 text-[11px] font-semibold text-warning">
                Pausa emocional activa para este turno
              </span>
            ) : null}

            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <label htmlFor="server-turn" className="sr-only">
                Tu respuesta al ciudadano
              </label>
              <input
                id="server-turn"
                type="text"
                value={inputText}
                onChange={(event) => {
                  if (handsFreeActive) stopHandsFree();
                  setInputText(event.target.value);
                }}
                disabled={
                  isConversationClosed ||
                  isSendingTurn ||
                  voice.isTranscribing
                }
                placeholder={
                  closureState?.outcome === "abandoned"
                    ? "El ciudadano se retiró de la ventanilla. Evaluando…"
                    : closureState?.outcome === "resolved"
                      ? "El ciudadano quedó tranquilo. Evaluando…"
                      : isConversationClosed
                        ? "Alcanzaste el máximo de 10 turnos. Evaluando…"
                        : "Escribe tu respuesta o toca Conversar…"
                }
                className="min-h-11 w-full min-w-0 rounded-full border border-line bg-surface px-4 text-sm text-ink placeholder:text-muted/70 transition-[border-color,box-shadow] duration-150 ease-confia focus:border-primary/50 focus:outline-none focus:ring-2 focus:ring-primary/15 focus-visible:outline-none disabled:bg-canvas-subtle sm:order-2 sm:w-auto sm:flex-1"
              />

              <div className="flex w-full items-center gap-2 sm:contents">
                <Button
                  type="button"
                  variant={isConversarPrimary ? "primary" : "secondary"}
                  size="md"
                  className="flex-1 sm:order-1 sm:flex-none"
                  aria-pressed={handsFreeActive || voice.isListening}
                  disabled={
                    !voice.voiceSupported ||
                    isConversationClosed ||
                    (isSendingTurn && !handsFreeActive) ||
                    voice.isTranscribing
                  }
                  onClick={handleMicToggle}
                  leadingIcon={
                    handsFreeActive || voice.isListening ? (
                      <Square className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
                    ) : (
                      <Mic
                        className={cn(
                          "h-4 w-4",
                          isConversarPrimary ? "text-on-color" : "text-primary"
                        )}
                        strokeWidth={1.5}
                        aria-hidden="true"
                      />
                    )
                  }
                >
                  {voice.isTranscribing
                    ? "Transcribiendo…"
                    : handsFreeActive || voice.isListening
                      ? "Pausar voz"
                      : "Conversar"}
                </Button>

                {voice.isListening ? (
                  <Button
                    type="button"
                    variant="secondary"
                    size="md"
                    className="sm:order-3"
                    onClick={() => voice.stopListening()}
                  >
                    Enviar ahora
                  </Button>
                ) : null}

                <Button
                  type="submit"
                  variant={hasTypedText ? "primary" : "secondary"}
                  size="md"
                  className="flex-1 sm:order-4 sm:flex-none"
                  disabled={
                    isConversationClosed ||
                    isSendingTurn ||
                    voice.isListening ||
                    voice.isTranscribing ||
                    !hasTypedText
                  }
                  leadingIcon={
                    <Send className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                  }
                >
                  Enviar
                </Button>
              </div>
            </div>
            </form>
          </div>

          {isDesktop ? (
            <DesktopCameraPanel camera={camera} compact={isSidebarOpen} />
          ) : null}
        </div>
      </section>

      {showPausePanel ? (
        <EmotionalPausePanel
          emotionLevel={emotionLevel}
          onClose={() => setShowPausePanel(false)}
          onResumeCalm={handleResumeCalm}
          onRequestHandoff={handleRequestHandoff}
        />
      ) : null}

      <OnboardingIntro
        open={isOnboardingOpen}
        entityName={activeEntityName}
        onClose={() => setIsOnboardingOpen(false)}
      />

      <LeaderboardModal
        open={isLeaderboardOpen}
        initialTab="ranking"
        onClose={() => setIsLeaderboardOpen(false)}
      />
    </div>
  );
}
