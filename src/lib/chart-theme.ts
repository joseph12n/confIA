/**
 * Colores de las series de datos para Recharts.
 *
 * Recharts escribe los colores como atributos SVG, donde `var()` no se resuelve,
 * así que estas constantes replican los tokens de la sección "Series de datos" de
 * `src/app/globals.css`. Si cambias un token allí, actualízalo también aquí.
 */
export const CHART_COLORS = {
  empathy: "#225495",
  clarity: "#1f7a4d",
  deescalation: "#8a5a00",
  resolution: "#000000",
  grid: "#e4e6ea",
  axis: "#595a5c",
  ink: "#000000",
  surface: "#ffffff",
  border: "#e4e6ea",
} as const;
