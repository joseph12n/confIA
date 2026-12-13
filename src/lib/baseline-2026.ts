/**
 * Línea base 2026 de Cuidadores de la Confianza (datos reales, solo agregados).
 *
 * Fuente: seguimiento 2026 del programa (tablero público de la Secretaría General),
 * con datos de marzo a noviembre de 2026. Cifras calculadas sobre 5.773 servidores y
 * 18.289 asistencias. Sin datos personales (Ley 1581 de 2012).
 *
 * Son las mismas cifras citadas en README.md y docs/plan-maestro.md; si se actualizan
 * allí, actualizarlas aquí también.
 */
export interface BaselineStat {
  value: string;
  label: string;
  detail: string;
}

export const BASELINE_2026 = {
  period: "marzo–noviembre 2026",
  source:
    "Seguimiento 2026 de Cuidadores de la Confianza (Secretaría General). Datos agregados, sin información personal.",
  stats: [
    {
      value: "57 %",
      label: "asistió a una sola sesión",
      detail: "de 5.773 servidores entrenados (mediana: 1 sesión)",
    },
    {
      value: "886",
      label: "a una sesión de certificarse",
      detail: "tienen 2 de las 3 sesiones; activarlos subiría las certificaciones un 55 %",
    },
    {
      value: "11 %",
      label: "vuelve tras el curso asincrónico",
      detail: "frente a 51 % de quienes empiezan en una sesión virtual en vivo",
    },
    {
      value: "97,7 %",
      label: "califica la satisfacción en 4–5",
      detail: "la encuesta está en el techo y no distingue una buena atención de una mala",
    },
  ] satisfies BaselineStat[],
  entityGap:
    "La certificación varía de 92 % a 2–3 % según la entidad: depende más de cómo convoca cada una que del contenido.",
  /**
   * % de servidores con 3+ sesiones en 2026 (1.621 de 5.773; regla de certificación
   * inferida). Referencia para el KPI `repeatRatePercent` de /impacto.
   * Fuente: docs/CONTEXTO-MAESTRO.md.
   */
  threePlusRatePercent: 28,
} as const;

/**
 * Por debajo de este número de participantes, /impacto no muestra agregados ni
 * distribución 1 / 2 / 3+: con tan pocas personas, los conteos y promedios
 * apuntan a alguien concreto (Ley 1581 de 2012, N7).
 */
export const MIN_PARTICIPANTS_FOR_DISTRIBUTION = 5;

/**
 * Mínimo de sesiones por entidad para mostrar su fila numérica en la comparativa
 * de /impacto sin reidentificar a personas concretas.
 */
export const MIN_SESSIONS_FOR_ENTITY_ROW = MIN_PARTICIPANTS_FOR_DISTRIBUTION;

export interface ImpactPrivacyPolicy {
  /** Verdadero solo cuando hay >= MIN_PARTICIPANTS_FOR_DISTRIBUTION participantes. */
  showAggregates: boolean;
  /** Modo C3 del banner "Última práctica registrada": false oculta alias y puntaje. */
  showLatestPracticeDetails: boolean;
  /** Aviso de datos demo oculto bajo umbral para no exponer conteos totales. */
  showDemoSessionsNotice: boolean;
}

/**
 * Bandera única de privacidad para /impacto: sincroniza todas las tarjetas
 * evaluadas del tablero para que ninguna filtre puntajes, alertas o conteos
 * cuando la muestra es inferior a `MIN_PARTICIPANTS_FOR_DISTRIBUTION`.
 */
export function getImpactPrivacyPolicy(participants: number): ImpactPrivacyPolicy {
  const meetsThreshold =
    Number.isFinite(participants) &&
    participants >= MIN_PARTICIPANTS_FOR_DISTRIBUTION;

  return {
    showAggregates: meetsThreshold,
    showLatestPracticeDetails: meetsThreshold,
    showDemoSessionsNotice: meetsThreshold,
  };
}

/**
 * Determina si una fila de la comparativa entre entidades puede mostrar sus
 * columnas numéricas (incluida la columna Sesiones).
 */
export function showEntityComparisonMetrics(
  entitySessions: number,
  participants: number
): boolean {
  return (
    getImpactPrivacyPolicy(participants).showAggregates &&
    Number.isFinite(entitySessions) &&
    entitySessions >= MIN_SESSIONS_FOR_ENTITY_ROW
  );
}
