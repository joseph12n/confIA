"use client";

import { useEffect, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  FileText,
  Globe,
  Loader2,
  Sparkles,
} from "lucide-react";
import type {
  CreateScenarioResponse,
  Entity,
  ScenarioDraft,
} from "@/lib/schemas";

const GENERATE_ERROR_FALLBACK = "No se pudo generar el borrador.";

interface GenerateErrorBody {
  error?: string;
  issues?: {
    formErrors: string[];
    fieldErrors: Record<string, string[]>;
  };
}

interface PublishedScenario {
  id: string;
  title: string;
  persistedIn: "database" | "mock";
}

async function readGenerateErrorMessage(res: Response): Promise<string> {
  try {
    const body = (await res.json()) as GenerateErrorBody | null;
    const fieldMessages = Object.values(body?.issues?.fieldErrors ?? {});
    const specific =
      fieldMessages[0]?.[0] ??
      body?.issues?.formErrors?.[0] ??
      body?.error ??
      "";
    const trimmed = specific.trim();
    return trimmed.length > 0 ? trimmed : GENERATE_ERROR_FALLBACK;
  } catch {
    return GENERATE_ERROR_FALLBACK;
  }
}

export default function EntidadesPage() {
  const [entities, setEntities] = useState<Entity[]>([]);
  const [isLoadingEntities, setIsLoadingEntities] = useState<boolean>(true);
  const [selectedEntityId, setSelectedEntityId] = useState<string>("");
  const [sourceType, setSourceType] = useState<"url" | "text">("url");
  const [sourceUrl, setSourceUrl] = useState<string>(
    "https://www.habitatbogota.gov.co/"
  );
  const [rawText, setRawText] = useState<string>("");

  const [isGenerating, setIsGenerating] = useState<boolean>(false);
  const [isPublishing, setIsPublishing] = useState<boolean>(false);
  const [draft, setDraft] = useState<ScenarioDraft | null>(null);
  const [draftFromUnreadableUrl, setDraftFromUnreadableUrl] =
    useState<boolean>(false);
  const [publishedScenario, setPublishedScenario] =
    useState<PublishedScenario | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const catalogEmpty = !isLoadingEntities && entities.length === 0 && !errorMessage;
  const canGenerate = !isGenerating && !isLoadingEntities && entities.length > 0;

  useEffect(() => {
    fetch("/api/entities", { cache: "no-store" })
      .then((res) => res.json())
      .then((data: { entities: Entity[] }) => {
        setEntities(data.entities);
        if (data.entities[0]) {
          setSelectedEntityId(data.entities[0].id);
        }
      })
      .catch(() => {
        setErrorMessage("No fue posible cargar la lista de entidades.");
      })
      .finally(() => {
        setIsLoadingEntities(false);
      });
  }, []);

  async function handleGenerate(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedEntityId || isGenerating) return;

    setIsGenerating(true);
    setErrorMessage(null);
    setPublishedScenario(null);

    try {
      const res = await fetch("/api/scenarios/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          entityId: selectedEntityId,
          sourceType,
          sourceUrl: sourceType === "url" ? sourceUrl.trim() : undefined,
          rawText: sourceType === "text" ? rawText.trim() : undefined,
        }),
      });

      if (!res.ok) {
        throw new Error(await readGenerateErrorMessage(res));
      }

      const generated = (await res.json()) as ScenarioDraft;
      setDraft(generated);
      setDraftFromUnreadableUrl(
        sourceType === "url" && generated.sourceMode !== "firecrawl"
      );
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Error generando borrador."
      );
    } finally {
      setIsGenerating(false);
    }
  }

  async function handlePublish(e: React.FormEvent) {
    e.preventDefault();
    if (!draft || !selectedEntityId || isPublishing) return;

    setIsPublishing(true);
    setErrorMessage(null);

    try {
      const res = await fetch("/api/scenarios", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          entityId: selectedEntityId,
          title: draft.title,
          tramiteContext: draft.tramiteContext,
          citizenPersona: draft.citizenPersona,
          initialMessage: draft.initialMessage,
          protocolPoints: draft.protocolPoints,
          sourceUrl: draft.sourceUrl ?? null,
        }),
      });

      if (!res.ok) {
        throw new Error("No se pudo publicar el escenario.");
      }

      const created = (await res.json()) as CreateScenarioResponse;
      setPublishedScenario({
        id: created.scenario.id,
        title: created.scenario.title,
        persistedIn: created.persistedIn,
      });
      setDraft(null);
      setDraftFromUnreadableUrl(false);
    } catch {
      setErrorMessage("No fue posible guardar el escenario.");
    } finally {
      setIsPublishing(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="rounded-lg border border-[#E2E8F0] bg-white p-6">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-xl font-bold text-[#0F172A]">
              Fábrica Autónoma de Escenarios por Entidad
            </h1>
            <p className="mt-1 text-sm text-[#475569]">
              Convierte una URL oficial (Firecrawl, máx. 7.000 caracteres) o un
              texto de protocolo en una micro-práctica lista en 30 segundos.
            </p>
          </div>
          <span className="rounded border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-1 text-xs font-medium text-[#1E3A8A]">
            Rol: Líder de Entidad
          </span>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <form
          onSubmit={handleGenerate}
          className="space-y-4 rounded-lg border border-[#E2E8F0] bg-white p-5 lg:col-span-5"
        >
          <div>
            <label
              htmlFor="factory-entity"
              className="block text-xs font-semibold text-[#0F172A]"
            >
              Entidad responsable
            </label>
            <select
              id="factory-entity"
              value={selectedEntityId}
              onChange={(e) => setSelectedEntityId(e.target.value)}
              disabled={isLoadingEntities || entities.length === 0}
              className="mt-1 w-full rounded-md border border-[#E2E8F0] bg-white px-3 py-2 text-sm text-[#0F172A] disabled:bg-[#F8FAFC] disabled:text-[#475569]"
            >
              {entities.length === 0 && (
                <option value="">
                  {isLoadingEntities
                    ? "Cargando entidades..."
                    : "Sin entidades registradas"}
                </option>
              )}
              {entities.map((ent) => (
                <option key={ent.id} value={ent.id}>
                  {ent.name}
                </option>
              ))}
            </select>
          </div>

          {catalogEmpty && (
            <div
              role="status"
              className="flex items-start gap-2 rounded-md border border-[#FDE68A] bg-[#FFFBEB] px-3 py-2.5 text-xs text-[#D97706]"
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                Todavía no hay entidades registradas en el catálogo, así que no
                es posible generar un borrador. Registra una entidad para
                continuar.
              </span>
            </div>
          )}

          <div>
            <span className="block text-xs font-semibold text-[#0F172A]">
              Fuente del trámite o protocolo
            </span>
            <div className="mt-1.5 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setSourceType("url")}
                className={`flex items-center justify-center gap-2 rounded-md border px-3 py-2 text-xs font-semibold ${
                  sourceType === "url"
                    ? "border-[#1E3A8A] bg-[#1E3A8A] text-white"
                    : "border-[#E2E8F0] bg-[#F8FAFC] text-[#475569]"
                }`}
              >
                <Globe className="h-3.5 w-3.5" aria-hidden="true" />
                URL oficial (Firecrawl)
              </button>
              <button
                type="button"
                onClick={() => setSourceType("text")}
                className={`flex items-center justify-center gap-2 rounded-md border px-3 py-2 text-xs font-semibold ${
                  sourceType === "text"
                    ? "border-[#1E3A8A] bg-[#1E3A8A] text-white"
                    : "border-[#E2E8F0] bg-[#F8FAFC] text-[#475569]"
                }`}
              >
                <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                Texto de protocolo
              </button>
            </div>
          </div>

          {sourceType === "url" ? (
            <div>
              <label
                htmlFor="source-url"
                className="block text-xs font-semibold text-[#0F172A]"
              >
                URL oficial de Bogotá / entidad
              </label>
              <input
                id="source-url"
                type="url"
                required
                value={sourceUrl}
                onChange={(e) => setSourceUrl(e.target.value)}
                placeholder="https://www.habitatbogota.gov.co/..."
                className="mt-1 w-full rounded-md border border-[#E2E8F0] bg-white px-3 py-2 text-sm text-[#0F172A]"
              />
            </div>
          ) : (
            <div>
              <label
                htmlFor="raw-protocol-text"
                className="block text-xs font-semibold text-[#0F172A]"
              >
                Pega el protocolo o lineamiento del trámite
              </label>
              <textarea
                id="raw-protocol-text"
                rows={5}
                required
                value={rawText}
                onChange={(e) => setRawText(e.target.value)}
                placeholder="Ej. Para radicar solicitud de subsidio de arrendamiento solidario..."
                className="mt-1 w-full rounded-md border border-[#E2E8F0] bg-white px-3 py-2 text-sm text-[#0F172A]"
              />
            </div>
          )}

          {errorMessage && (
            <div
              role="alert"
              className="rounded-md border border-[#FECACA] bg-[#FEF2F2] px-3 py-2 text-xs text-[#DC2626]"
            >
              {errorMessage}
            </div>
          )}

          {publishedScenario && (
            <div
              role="status"
              className={`flex items-start gap-2 rounded-md border px-3 py-2.5 text-xs ${
                publishedScenario.persistedIn === "database"
                  ? "border-[#A7F3D0] bg-[#ECFDF5] text-[#059669]"
                  : "border-[#FDE68A] bg-[#FFFBEB] text-[#D97706]"
              }`}
            >
              {publishedScenario.persistedIn === "database" ? (
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              ) : (
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              )}
              <div className="space-y-1">
                <p>
                  {publishedScenario.persistedIn === "database"
                    ? `Escenario "${publishedScenario.title}" publicado en PostgreSQL.`
                    : `Escenario "${publishedScenario.title}" guardado solo en memoria: se perderá al reiniciar el servidor.`}
                </p>
                <a
                  href={`/?scenario=${publishedScenario.id}`}
                  className="inline-block font-semibold text-[#1E3A8A] underline underline-offset-2 hover:text-[#1E40AF] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E3A8A]"
                >
                  Abrir en la Cabina de Práctica
                </a>
              </div>
            </div>
          )}

          <button
            type="submit"
            disabled={!canGenerate}
            className="inline-flex w-full items-center justify-center gap-2 rounded-md bg-[#1E3A8A] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#1E40AF] disabled:opacity-50"
          >
            {isGenerating ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <Sparkles className="h-4 w-4" aria-hidden="true" />
            )}
            Generar borrador de escenario
          </button>
        </form>

        <div className="rounded-lg border border-[#E2E8F0] bg-white p-5 lg:col-span-7">
          {!draft ? (
            <div className="flex h-full min-h-[260px] flex-col items-center justify-center text-center">
              <p className="text-sm font-semibold text-[#0F172A]">
                Vista previa editable del escenario
              </p>
              <p className="mt-1 max-w-md text-xs text-[#475569]">
                Genera un borrador desde una URL oficial o texto de protocolo
                para ajustar el perfil del ciudadano y publicarlo en PostgreSQL.
              </p>
            </div>
          ) : (
            <form onSubmit={handlePublish} className="space-y-4">
              <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-3">
                <h2 className="text-base font-bold text-[#0F172A]">
                  Ajusta y publica el escenario
                </h2>
                <span className="rounded border border-[#E2E8F0] bg-[#F8FAFC] px-2 py-0.5 text-[11px] font-medium text-[#475569]">
                  Origen: {draft.sourceMode}
                </span>
              </div>

              {draftFromUnreadableUrl && (
                <div
                  role="status"
                  className="flex items-start gap-2 rounded-md border border-[#FDE68A] bg-[#FFFBEB] px-3 py-2.5 text-xs text-[#D97706]"
                >
                  <AlertTriangle
                    className="mt-0.5 h-4 w-4 shrink-0"
                    aria-hidden="true"
                  />
                  <span>
                    No pudimos leer la URL oficial, así que este borrador es
                    simulado. Cambia a “Texto de protocolo” y pega el contenido
                    real del trámite antes de publicar.
                  </span>
                </div>
              )}

              <div>
                <label
                  htmlFor="draft-title"
                  className="block text-xs font-semibold text-[#0F172A]"
                >
                  Título del escenario
                </label>
                <input
                  id="draft-title"
                  type="text"
                  required
                  value={draft.title}
                  onChange={(e) =>
                    setDraft({ ...draft, title: e.target.value })
                  }
                  className="mt-1 w-full rounded-md border border-[#E2E8F0] px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label
                  htmlFor="draft-tramite-context"
                  className="block text-xs font-semibold text-[#0F172A]"
                >
                  Contexto del trámite
                </label>
                <textarea
                  id="draft-tramite-context"
                  rows={2}
                  required
                  value={draft.tramiteContext}
                  onChange={(e) =>
                    setDraft({ ...draft, tramiteContext: e.target.value })
                  }
                  className="mt-1 w-full rounded-md border border-[#E2E8F0] px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label
                  htmlFor="draft-citizen-persona"
                  className="block text-xs font-semibold text-[#0F172A]"
                >
                  Perfil del ciudadano simulado
                </label>
                <input
                  id="draft-citizen-persona"
                  type="text"
                  required
                  value={draft.citizenPersona}
                  onChange={(e) =>
                    setDraft({ ...draft, citizenPersona: e.target.value })
                  }
                  className="mt-1 w-full rounded-md border border-[#E2E8F0] px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label
                  htmlFor="draft-initial-message"
                  className="block text-xs font-semibold text-[#0F172A]"
                >
                  Frase inicial hablada (Mensaje 0)
                </label>
                <textarea
                  id="draft-initial-message"
                  rows={2}
                  required
                  value={draft.initialMessage}
                  onChange={(e) =>
                    setDraft({ ...draft, initialMessage: e.target.value })
                  }
                  className="mt-1 w-full rounded-md border border-[#E2E8F0] px-3 py-2 text-sm"
                />
              </div>

              <fieldset>
                <legend className="block text-xs font-semibold text-[#0F172A]">
                  3 Puntos clave del protocolo
                </legend>
                <div className="mt-1.5 space-y-2">
                  {draft.protocolPoints.map((point, idx) => (
                    <div key={`protocol-point-${idx}`}>
                      <label
                        htmlFor={`protocol-point-${idx}`}
                        className="sr-only"
                      >
                        Punto clave {idx + 1} del protocolo
                      </label>
                      <input
                        id={`protocol-point-${idx}`}
                        type="text"
                        required
                        value={point}
                        onChange={(e) => {
                          const next = [...draft.protocolPoints];
                          next[idx] = e.target.value;
                          setDraft({ ...draft, protocolPoints: next });
                        }}
                        className="w-full rounded-md border border-[#E2E8F0] px-3 py-1.5 text-sm"
                      />
                    </div>
                  ))}
                </div>
              </fieldset>

              <button
                type="submit"
                disabled={isPublishing}
                className="inline-flex items-center gap-2 rounded-md bg-[#059669] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#047857] disabled:opacity-50"
              >
                {isPublishing ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                )}
                Publicar escenario
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
