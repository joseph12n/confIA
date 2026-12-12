"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  CheckCircle,
  Loader2,
  Mic,
  MicOff,
  Send,
  Volume2,
  VolumeX,
} from "lucide-react";
import { EvaluationReport } from "@/components/interview/EvaluationReport";
import type {
  ChatResponse,
  Entity,
  EvaluateResponse,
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
  const [shouldWrapUp, setShouldWrapUp] = useState<boolean>(false);

  const [isLoadingInitial, setIsLoadingInitial] = useState<boolean>(true);
  const [isSendingTurn, setIsSendingTurn] = useState<boolean>(false);
  const [isEvaluating, setIsEvaluating] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [evaluation, setEvaluation] = useState<EvaluateResponse | null>(null);

  const [ttsEnabled, setTtsEnabled] = useState<boolean>(true);
  const [isListening, setIsListening] = useState<boolean>(false);
  const [speechSupported, setSpeechSupported] = useState<boolean>(false);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const voicesRef = useRef<SpeechSynthesisVoice[]>([]);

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
      if ("speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
      recognitionRef.current?.stop();
    };
  }, []);

  function cancelSpeech() {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
  }

  function speakCitizenText(text: string) {
    if (
      !ttsEnabled ||
      typeof window === "undefined" ||
      !("speechSynthesis" in window)
    ) {
      return;
    }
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
    window.speechSynthesis.speak(utterance);
  }

  useEffect(() => {
    let active = true;
    async function loadCatalog() {
      try {
        const [entitiesRes, meRes] = await Promise.all([
          fetch("/api/entities", { cache: "no-store" }),
          fetch("/api/auth/me", { cache: "no-store" }),
        ]);
        if (!entitiesRes.ok) throw new Error("No se pudieron cargar las entidades.");
        const data = (await entitiesRes.json()) as {
          entities: Entity[];
          scenarios: Scenario[];
        };
        const me = meRes.ok
          ? ((await meRes.json()) as {
              authenticated?: boolean;
              user?: { displayName: string; entityId: string } | null;
            })
          : null;
        if (!active) return;

        setEntities(data.entities);
        setScenarios(data.scenarios);
        if (me?.authenticated && me.user) {
          setServerName(me.user.displayName);
        }
        const preferredEntity =
          (me?.authenticated && me.user
            ? data.entities.find((e) => e.id === me.user?.entityId)
            : undefined) ?? data.entities[0];
        if (preferredEntity) {
          setSelectedEntityId(preferredEntity.id);
          const firstScenario = data.scenarios.find(
            (s) => s.entityId === preferredEntity.id
          );
          if (firstScenario) {
            setSelectedScenarioId(firstScenario.id);
            setTranscript([
              { role: "citizen", text: firstScenario.initialMessage },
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
    loadCatalog();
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

  const serverTurnsCount = useMemo(
    () => transcript.filter((t) => t.role === "server").length,
    [transcript]
  );

  function resetInterviewWithScenario(scenario: Scenario | null) {
    cancelSpeech();
    recognitionRef.current?.stop();
    setIsListening(false);
    setEvaluation(null);
    setErrorMessage(null);
    setShouldWrapUp(false);
    setEmotionLevel("medium");
    setInputText("");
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
    if (!speechSupported || typeof window === "undefined" || serverTurnsCount >= 4) {
      return;
    }

    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
      return;
    }

    // Blindaje anti-eco: cancelar TTS antes de abrir micrófono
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
      setInputText(combined.trim());
    };
    recognition.onerror = () => setIsListening(false);
    recognition.onend = () => setIsListening(false);

    recognitionRef.current = recognition;
    setIsListening(true);
    recognition.start();
  }

  async function handleSendTurn(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = inputText.trim();
    if (
      !trimmed ||
      !selectedEntityId ||
      !selectedScenarioId ||
      isSendingTurn ||
      serverTurnsCount >= 4
    ) {
      return;
    }

    cancelSpeech();
    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
    }

    const updatedTranscript: TranscriptTurn[] = [
      ...transcript,
      { role: "server", text: trimmed },
    ];
    setTranscript(updatedTranscript);
    setInputText("");
    setErrorMessage(null);
    setIsSendingTurn(true);

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          entityId: selectedEntityId,
          scenarioId: selectedScenarioId,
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
      setShouldWrapUp(data.shouldWrapUp);
      speakCitizenText(data.reply);
    } catch {
      setErrorMessage("No fue posible recibir la respuesta del ciudadano.");
    } finally {
      setIsSendingTurn(false);
    }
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
      window.dispatchEvent(new Event("confia:auth-updated"));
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
          <div className="flex items-center gap-3">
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
          </div>

          <div className="flex items-center gap-2">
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

        <div
          role="log"
          aria-live="polite"
          aria-relevant="additions text"
          aria-label="Transcripción de la práctica"
          className="flex-1 space-y-3 overflow-y-auto p-5"
          style={{ minHeight: "340px", maxHeight: "460px" }}
        >
          {transcript.map((turn, index) => (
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
              </div>
            </div>
          ))}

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
          <div className="flex flex-col gap-2 sm:flex-row">
            <button
              type="button"
              onClick={toggleVoiceInput}
              disabled={!speechSupported || serverTurnsCount >= 4}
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
              onChange={(e) => setInputText(e.target.value)}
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
