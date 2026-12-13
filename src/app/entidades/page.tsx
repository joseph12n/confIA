"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Columns2,
  FileText,
  Globe,
  Sparkles,
  X,
} from "lucide-react";
import {
  Alert,
  Badge,
  Button,
  Card,
  CollapsiblePanel,
  EmptyState,
  Field,
  IconButton,
  SectionHeader,
  SegmentedControl,
  controlClasses,
} from "@/components/ui";
import type {
  CreateScenarioResponse,
  Entity,
  ScenarioDraft,
} from "@/lib/schemas";
import { useSession } from "@/components/auth/use-session";
import { validateProtocolText } from "@/lib/text-validation";
import { useIsDesktop } from "@/lib/use-is-desktop";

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

const SOURCE_OPTIONS = [
  {
    value: "url",
    label: "URL oficial",
    icon: <Globe className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />,
  },
  {
    value: "text",
    label: "Texto de protocolo",
    icon: <FileText className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />,
  },
] as const;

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
  const { user, isLoading: isSessionLoading } = useSession();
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

  const isDesktop = useIsDesktop();
  const [isPanelOpen, setIsPanelOpen] = useState<boolean>(true);
  const [isMobilePanelOpen, setIsMobilePanelOpen] = useState<boolean>(false);

  /**
   * Un líder de entidad solo publica en la suya (el backend responde 403 si no).
   * La lista se recorta para que el formulario no ofrezca una opción que fallará.
   */
  const scopedEntities = useMemo(() => {
    if (user?.role === "entity_lead" && user.entityId) {
      return entities.filter((entity) => entity.id === user.entityId);
    }
    return entities;
  }, [entities, user?.role, user?.entityId]);

  const isEntityLocked = user?.role === "entity_lead" && Boolean(user.entityId);
  const catalogEmpty = !isLoadingEntities && scopedEntities.length === 0 && !errorMessage;
  // Mientras la sesión carga no se conoce el rol: no se ofrece generar para no
  // arriesgar un 403 por publicar en una entidad que no es la propia.
  const canGenerate =
    !isGenerating &&
    !isLoadingEntities &&
    !isSessionLoading &&
    scopedEntities.length > 0;

  useEffect(() => {
    function handlePageShow(event: PageTransitionEvent) {
      if (event.persisted) {
        window.location.reload();
      }
    }

    window.addEventListener("pageshow", handlePageShow);
    return () => window.removeEventListener("pageshow", handlePageShow);
  }, []);

  useEffect(() => {
    fetch("/api/entities", { cache: "no-store" })
      .then((res) => res.json())
      .then((data: { entities: Entity[] }) => {
        setEntities(data.entities);
      })
      .catch(() => {
        setErrorMessage("No fue posible cargar la lista de entidades.");
      })
      .finally(() => {
        setIsLoadingEntities(false);
      });
  }, []);

  useEffect(() => {
    if (scopedEntities.length === 0) {
      return;
    }
    setSelectedEntityId((current) =>
      scopedEntities.some((entity) => entity.id === current)
        ? current
        : scopedEntities[0].id
    );
  }, [scopedEntities]);

  async function handleGenerate(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedEntityId || isGenerating) return;

    if (sourceType === "text") {
      const check = validateProtocolText(rawText);
      if (!check.valid) {
        setErrorMessage(check.reason);
        setDraft(null);
        setDraftFromUnreadableUrl(false);
        setPublishedScenario(null);
        return;
      }
    }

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

      if (res.status === 401) {
        window.location.replace("/login?next=/entidades");
        return;
      }

      if (!res.ok) {
        throw new Error(await readGenerateErrorMessage(res));
      }

      const generated = (await res.json()) as ScenarioDraft;
      setDraft(generated);
      setDraftFromUnreadableUrl(
        sourceType === "url" && generated.sourceMode !== "firecrawl"
      );
    } catch (err) {
      setDraft(null);
      setDraftFromUnreadableUrl(false);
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

      if (res.status === 401) {
        window.location.replace("/login?next=/entidades");
        return;
      }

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

  const generatorPanel = (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between lg:hidden">
        <p className="font-display text-lg font-semibold text-ink">
          Origen del protocolo
        </p>
        <IconButton
          label="Cerrar panel de origen"
          icon={<X className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />}
          onClick={() => setIsMobilePanelOpen(false)}
        />
      </div>

      <Card className="flex flex-col gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-interactive">
            Paso 1
          </p>
          <h2 className="mt-1 font-display text-lg font-semibold text-ink">
            Origen del protocolo
          </h2>
          <p className="mt-1 text-sm leading-relaxed text-muted">
            Convierte una URL oficial (Firecrawl, máx. 7.000 caracteres) o un
            texto de protocolo en una micro-práctica lista en 30 segundos.
          </p>
        </div>

        <form onSubmit={handleGenerate} className="flex flex-col gap-4">
          <Field
            id="factory-entity"
            label="Entidad responsable"
            hint={
              isEntityLocked
                ? "Solo puedes publicar escenarios de tu entidad."
                : undefined
            }
          >
            <select
              id="factory-entity"
              value={selectedEntityId}
              onChange={(event) => setSelectedEntityId(event.target.value)}
              disabled={
                isLoadingEntities ||
                isSessionLoading ||
                scopedEntities.length === 0 ||
                isEntityLocked
              }
              className={controlClasses}
            >
              {scopedEntities.length === 0 ? (
                <option value="">
                  {isLoadingEntities
                    ? "Cargando entidades..."
                    : "Sin entidades registradas"}
                </option>
              ) : null}
              {scopedEntities.map((entity) => (
                <option key={entity.id} value={entity.id}>
                  {entity.name}
                </option>
              ))}
            </select>
          </Field>

          {catalogEmpty ? (
            <Alert tone="warning" title="Catálogo vacío">
              Todavía no hay entidades registradas, así que no es posible generar
              un borrador. Registra una entidad para continuar.
            </Alert>
          ) : null}

          <div className="flex flex-col gap-1.5">
            <span className="text-sm font-semibold text-ink">
              Fuente del trámite o protocolo
            </span>
            <SegmentedControl
              name="scenario-source"
              ariaLabel="Fuente del trámite o protocolo"
              options={SOURCE_OPTIONS}
              value={sourceType}
              onChange={setSourceType}
            />
          </div>

          {sourceType === "url" ? (
            <Field
              id="source-url"
              label="URL oficial de Bogotá / entidad"
              hint="Se lee solo el contenido principal de la página."
            >
              <input
                id="source-url"
                type="url"
                required
                value={sourceUrl}
                onChange={(event) => setSourceUrl(event.target.value)}
                placeholder="https://www.habitatbogota.gov.co/..."
                className={controlClasses}
              />
            </Field>
          ) : (
            <Field
              id="raw-protocol-text"
              label="Pega el protocolo o lineamiento del trámite"
              hint="Mínimo 30 caracteres con palabras reales sobre el trámite o caso ciudadano."
            >
              <textarea
                id="raw-protocol-text"
                rows={5}
                required
                value={rawText}
                onChange={(event) => setRawText(event.target.value)}
                placeholder="Ej. Para radicar solicitud de subsidio de arrendamiento solidario..."
                className={controlClasses}
              />
            </Field>
          )}

          {errorMessage ? (
            <Alert tone="critical" role="alert">
              {errorMessage}
            </Alert>
          ) : null}

          {publishedScenario ? (
            <Alert
              tone={
                publishedScenario.persistedIn === "database"
                  ? "positive"
                  : "warning"
              }
              title={
                publishedScenario.persistedIn === "database"
                  ? `Escenario "${publishedScenario.title}" publicado en PostgreSQL.`
                  : `Escenario "${publishedScenario.title}" guardado solo en memoria.`
              }
            >
              {publishedScenario.persistedIn === "database" ? null : (
                <p>Se perderá al reiniciar el servidor.</p>
              )}
              <Link
                href={`/?scenario=${publishedScenario.id}`}
                className="mt-1 inline-block font-semibold text-interactive underline underline-offset-2"
              >
                Abrir en la Cabina de Práctica
              </Link>
            </Alert>
          ) : null}

          <Button
            type="submit"
            variant="primary"
            fullWidth
            disabled={!canGenerate}
            loading={isGenerating}
            leadingIcon={
              <Sparkles className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
            }
          >
            Generar borrador de escenario
          </Button>
        </form>
      </Card>
    </div>
  );

  return (
    <div className="niebla-roja flex min-h-[calc(100dvh-4rem)] w-full flex-col lg:flex-row">
      <CollapsiblePanel
        id="factory-panel"
        label="Origen del protocolo"
        isOpen={isPanelOpen}
        isMobileOpen={isMobilePanelOpen}
        onMobileClose={() => setIsMobilePanelOpen(false)}
      >
        {generatorPanel}
      </CollapsiblePanel>

      <section
        aria-label="Vista previa editable del escenario"
        className="flex min-w-0 flex-1 flex-col"
      >
        <div className="glass-surface mx-4 mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl px-5 py-4 shadow-card sm:mx-6">
          <div className="flex min-w-0 items-center gap-3">
            <IconButton
              label={
                isDesktop
                  ? isPanelOpen
                    ? "Ocultar el origen del protocolo"
                    : "Mostrar el origen del protocolo"
                  : "Abrir el origen del protocolo"
              }
              variant="surface"
              aria-expanded={isDesktop ? isPanelOpen : isMobilePanelOpen}
              aria-controls={
                isDesktop ? "factory-panel" : "factory-panel-dialog"
              }
              icon={
                isDesktop ? (
                  isPanelOpen ? (
                    <ArrowLeft className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
                  ) : (
                    <ArrowRight className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
                  )
                ) : (
                  <Columns2 className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
                )
              }
              onClick={() => {
                if (isDesktop) {
                  setIsPanelOpen((open) => !open);
                } else {
                  setIsMobilePanelOpen(true);
                }
              }}
            />
            <div className="min-w-0">
              <h1 className="font-display text-2xl font-black tracking-tight text-ink sm:text-3xl">
                Fábrica autónoma de escenarios
              </h1>
              <p className="mt-0.5 text-sm leading-relaxed text-muted">
                Genera, ajusta y publica escenarios de micro-práctica para tu
                entidad.
              </p>
            </div>
          </div>
          <Badge tone="interactive">Rol: Líder de Entidad</Badge>
        </div>

        <div className="flex-1 overflow-y-auto px-4 py-5 sm:px-6">
          {!draft ? (
            <EmptyState
              icon={<BookOpen className="h-6 w-6" strokeWidth={1.5} aria-hidden="true" />}
              title="Vista previa editable del escenario"
              description="Genera un borrador desde una URL oficial o texto de protocolo para ajustar el perfil del ciudadano y publicarlo en PostgreSQL."
              className="min-h-[320px] shadow-card"
            />
          ) : (
            <Card className="flex flex-col gap-5 shadow-raised">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-4">
                <SectionHeader
                  eyebrow="Paso 2"
                  title="Ajusta y publica el escenario"
                  description="Todo es editable antes de publicar."
                />
                <Badge tone="neutral">Origen: {draft.sourceMode}</Badge>
              </div>

              {draftFromUnreadableUrl ? (
                <Alert tone="warning" title="No pudimos leer la URL oficial">
                  Este borrador es simulado. Cambia a “Texto de protocolo” y pega
                  el contenido real del trámite antes de publicar.
                </Alert>
              ) : null}

              <form onSubmit={handlePublish} className="flex flex-col gap-4">
                <Field id="draft-title" label="Título del escenario">
                  <input
                    id="draft-title"
                    type="text"
                    required
                    value={draft.title}
                    onChange={(event) =>
                      setDraft({ ...draft, title: event.target.value })
                    }
                    className={controlClasses}
                  />
                </Field>

                <Field id="draft-tramite-context" label="Contexto del trámite">
                  <textarea
                    id="draft-tramite-context"
                    rows={2}
                    required
                    value={draft.tramiteContext}
                    onChange={(event) =>
                      setDraft({ ...draft, tramiteContext: event.target.value })
                    }
                    className={controlClasses}
                  />
                </Field>

                <Field
                  id="draft-citizen-persona"
                  label="Perfil del ciudadano simulado"
                >
                  <input
                    id="draft-citizen-persona"
                    type="text"
                    required
                    value={draft.citizenPersona}
                    onChange={(event) =>
                      setDraft({ ...draft, citizenPersona: event.target.value })
                    }
                    className={controlClasses}
                  />
                </Field>

                <Field
                  id="draft-initial-message"
                  label="Frase inicial hablada (Mensaje 0)"
                >
                  <textarea
                    id="draft-initial-message"
                    rows={2}
                    required
                    value={draft.initialMessage}
                    onChange={(event) =>
                      setDraft({ ...draft, initialMessage: event.target.value })
                    }
                    className={controlClasses}
                  />
                </Field>

                <fieldset className="flex flex-col gap-2">
                  <legend className="text-sm font-semibold text-ink">
                    3 puntos clave del protocolo
                  </legend>
                  {draft.protocolPoints.map((point, index) => (
                    <div key={`protocol-point-${index}`} className="flex items-start gap-2">
                      <span
                        aria-hidden="true"
                        className="tabular-nums mt-2 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-interactive-soft text-xs font-semibold text-interactive"
                      >
                        {index + 1}
                      </span>
                      <label
                        htmlFor={`protocol-point-${index}`}
                        className="sr-only"
                      >
                        Punto clave {index + 1} del protocolo
                      </label>
                      <input
                        id={`protocol-point-${index}`}
                        type="text"
                        required
                        value={point}
                        onChange={(event) => {
                          const nextPoints = [...draft.protocolPoints];
                          nextPoints[index] = event.target.value;
                          setDraft({ ...draft, protocolPoints: nextPoints });
                        }}
                        className={controlClasses}
                      />
                    </div>
                  ))}
                </fieldset>

                <Button
                  type="submit"
                  variant="positive"
                  loading={isPublishing}
                  className="self-start"
                >
                  Publicar escenario
                </Button>
              </form>
            </Card>
          )}
        </div>
      </section>
    </div>
  );
}
