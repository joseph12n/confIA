"use client";

import { Cross1Icon, ListBulletIcon, PersonIcon } from "@radix-ui/react-icons";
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
  /** Solo en móvil: cierra el drawer. */
  onClose?: () => void;
}

/** Columna izquierda de la cabina: configuración de la práctica y contexto del caso. */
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
          <p className="font-display text-lg font-semibold text-ink">
            Configura tu práctica
          </p>
          <IconButton
            label="Cerrar configuración"
            icon={<Cross1Icon className="h-4 w-4" aria-hidden="true" />}
            onClick={onClose}
          />
        </div>
      ) : null}

      <Card className="flex flex-col gap-4">
        <div>
          <h1 className="font-display text-lg font-semibold text-ink">
            Cabina de micro-práctica
          </h1>
          <p className="mt-1 text-sm leading-relaxed text-muted">
            Simula una atención real en ventanilla en 3–4 turnos y recibe
            evaluación calibrada según el Manual de Servicio v3.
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

        <Field id="scenario-select" label="Escenario de ventanilla">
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
          hint="Alias de demostración. No uses nombres reales, correos ni números de documento."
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
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-interactive">
              Contexto del caso
            </p>
            <p className="mt-2 text-sm leading-relaxed text-ink">
              {activeScenario.tramiteContext}
            </p>
          </div>

          <div className="flex items-start gap-2 rounded-sm bg-canvas-subtle p-3">
            <PersonIcon
              className="mt-0.5 h-4 w-4 shrink-0 text-interactive"
              aria-hidden="true"
            />
            <p className="text-xs leading-relaxed text-muted">
              <strong className="font-semibold text-ink">Ciudadano:</strong>{" "}
              {activeScenario.citizenPersona}
            </p>
          </div>

          <div>
            <p className="flex items-center gap-2 text-sm font-semibold text-ink">
              <ListBulletIcon className="h-4 w-4 text-interactive" aria-hidden="true" />
              Puntos clave del protocolo
            </p>
            <ol className="mt-2 flex flex-col gap-2">
              {activeScenario.protocolPoints.map((point, index) => (
                <li key={index} className="flex items-start gap-2.5 text-sm">
                  <span className="tabular-nums mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-interactive-soft text-xs font-semibold text-interactive">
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
