"use client";

import { useEffect, useState } from "react";
import { CheckCircle2, FileText, Globe, Loader2, Sparkles } from "lucide-react";
import type { Entity, ScenarioDraft } from "@/lib/schemas";

export default function EntidadesPage() {
  const [entities, setEntities] = useState<Entity[]>([]);
  const [selectedEntityId, setSelectedEntityId] = useState<string>("");
  const [sourceType, setSourceType] = useState<"url" | "text">("url");
  const [sourceUrl, setSourceUrl] = useState<string>(
    "https://www.habitatbogota.gov.co/"
  );
  const [rawText, setRawText] = useState<string>("");

  const [isGenerating, setIsGenerating] = useState<boolean>(false);
  const [isPublishing, setIsPublishing] = useState<boolean>(false);
  const [draft, setDraft] = useState<ScenarioDraft | null>(null);
  const [publishedMessage, setPublishedMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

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
      });
  }, []);

  async function handleGenerate(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedEntityId || isGenerating) return;

    setIsGenerating(true);
    setErrorMessage(null);
    setPublishedMessage(null);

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
        const err = (await res.json()) as { error?: string };
        throw new Error(err.error || "No se pudo generar el borrador.");
      }

      const generated = (await res.json()) as ScenarioDraft;
      setDraft(generated);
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

      const created = (await res.json()) as {
        scenario: { title: string };
      };
      setPublishedMessage(
        `Escenario "${created.scenario.title}" publicado. Ya aparece en la Cabina de Práctica (/).`
      );
      setDraft(null);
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
            <div className="rounded-md border border-[#FECACA] bg-[#FEF2F2] px-3 py-2 text-xs text-[#DC2626]">
              {errorMessage}
            </div>
          )}

          {publishedMessage && (
            <div className="flex items-start gap-2 rounded-md border border-[#A7F3D0] bg-[#ECFDF5] px-3 py-2.5 text-xs text-[#059669]">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{publishedMessage}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={isGenerating}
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

              <div>
                <label className="block text-xs font-semibold text-[#0F172A]">
                  Título del escenario
                </label>
                <input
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
                <label className="block text-xs font-semibold text-[#0F172A]">
                  Contexto del trámite
                </label>
                <textarea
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
                <label className="block text-xs font-semibold text-[#0F172A]">
                  Perfil del ciudadano simulado
                </label>
                <input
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
                <label className="block text-xs font-semibold text-[#0F172A]">
                  Frase inicial hablada (Mensaje 0)
                </label>
                <textarea
                  rows={2}
                  required
                  value={draft.initialMessage}
                  onChange={(e) =>
                    setDraft({ ...draft, initialMessage: e.target.value })
                  }
                  className="mt-1 w-full rounded-md border border-[#E2E8F0] px-3 py-2 text-sm"
                />
              </div>

              <div>
                <span className="block text-xs font-semibold text-[#0F172A]">
                  3 Puntos clave del protocolo
                </span>
                <div className="mt-1.5 space-y-2">
                  {draft.protocolPoints.map((point, idx) => (
                    <input
                      key={idx}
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
                  ))}
                </div>
              </div>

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
