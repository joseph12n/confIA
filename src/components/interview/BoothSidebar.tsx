"use client";

import { ListChecks, UserRound, X } from "lucide-react";
import { Button, Card, Field, IconButton, controlClasses } from "@/components/ui";
import type { Entity, Scenario } from "@/lib/schemas";

export interface BoothSidebarProps {
  entities: Entity[];
  scenarios: Scenario[];
  activeScenario: Scenario | null;
  selectedEntityId: string;
  selectedScenarioId: string;
  serverName: string;
  onEntityChange: (entityId: string) => void;
  onScenarioChange: (scenarioId: string) => void;
  onServerNameChange: (value: string) => void;
  /** Cierra el panel o drawer. */
  onClose?: () => void;
}

/** Panel de configuración de la práctica y ficha del escenario. */
export function BoothSidebar({
  entities,
  scenarios,
  activeScenario,
  selectedEntityId,
  selectedScenarioId,
  serverName,
  onEntityChange,
  onScenarioChange,
  onServerNameChange,
  onClose,
}: BoothSidebarProps) {
  return (
    <div className="flex flex-col gap-4">
      {onClose ? (
        <div className="flex items-center justify-between">
          <p className="font-display text-xl font-bold text-ink">
            Configura tu práctica
          </p>
          <IconButton
            label="Cerrar configuración"
            icon={<X className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />}
            onClick={onClose}
            variant="surface"
          />
        </div>
      ) : null}

      <Card className="flex flex-col gap-4">
        <div>
          <h2 className="font-display text-lg font-bold text-ink">
            Caso de ventanilla
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-muted">
            Elige la entidad y el caso. Practica en 3–4 turnos por voz o teclado.
          </p>
        </div>

        <Field id="entity-select" label="Entidad distrital">
          <select
            id="entity-select"
            value={selectedEntityId}
            onChange={(event) => onEntityChange(event.target.value)}
            className={controlClasses}
          >
            {entities.map((entity) => (
              <option key={entity.id} value={entity.id}>
                {entity.name}
              </option>
            ))}
          </select>
        </Field>

        <Field id="scenario-select" label="Escenario">
          <select
            id="scenario-select"
            value={selectedScenarioId}
            onChange={(event) => onScenarioChange(event.target.value)}
            className={controlClasses}
          >
            {scenarios.map((scenario) => (
              <option key={scenario.id} value={scenario.id}>
                {scenario.title}
              </option>
            ))}
          </select>
        </Field>

        <Field
          id="server-alias"
          label="Alias de práctica (sin PII real)"
          hint="No uses nombres reales, correos ni números de documento."
        >
          <input
            id="server-alias"
            type="text"
            value={serverName}
            onChange={(event) => onServerNameChange(event.target.value)}
            maxLength={80}
            autoComplete="off"
            aria-describedby="server-alias-hint"
            placeholder="Alias seguro para el reporte"
            className={controlClasses}
          />
        </Field>
      </Card>

      {activeScenario ? (
        <Card className="flex flex-col gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.12em] text-interactive">
              Contexto del trámite
            </p>
            <p className="mt-1.5 text-sm leading-relaxed text-ink">
              {activeScenario.tramiteContext}
            </p>
          </div>

          <div className="flex items-start gap-2.5 rounded-sm bg-surface-muted p-3">
            <UserRound
              className="mt-0.5 h-4 w-4 shrink-0 text-interactive"
              strokeWidth={1.5}
              aria-hidden="true"
            />
            <p className="text-xs leading-relaxed text-muted">
              <strong className="font-semibold text-ink">Ciudadano:</strong>{" "}
              {activeScenario.citizenPersona}
            </p>
          </div>

          <div>
            <p className="flex items-center gap-2 text-sm font-semibold text-ink">
              <ListChecks
                className="h-4 w-4 text-primary"
                strokeWidth={1.5}
                aria-hidden="true"
              />
              Puntos del protocolo
            </p>
            <ol className="mt-2 flex flex-col gap-2">
              {activeScenario.protocolPoints.map((point, index) => (
                <li key={index} className="flex items-start gap-2.5 text-xs">
                  <span className="tabular-nums mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary-soft text-[11px] font-bold text-primary">
                    {index + 1}
                  </span>
                  <span className="leading-relaxed text-muted">{point}</span>
                </li>
              ))}
            </ol>
          </div>
        </Card>
      ) : (
        <Card className="flex flex-col gap-3">
          <p className="text-sm font-semibold text-ink">
            No hay escenarios para esta entidad
          </p>
          <p className="text-sm leading-relaxed text-muted">
            Elige otra entidad o publica un escenario desde la Fábrica de
            escenarios.
          </p>
          <Button variant="secondary" size="sm" className="self-start" disabled>
            Sin escenarios disponibles
          </Button>
        </Card>
      )}
    </div>
  );
}
