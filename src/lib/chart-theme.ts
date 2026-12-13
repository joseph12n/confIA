/**
 * Colores de las series de datos para Recharts («Niebla Bogotá» v2).
 *
 * Recharts escribe los colores como atributos SVG, donde `var()` no se resuelve,
 * así que estas constantes replican los tokens de `src/app/globals.css`.
 */
export const CHART_COLORS = {
  empathy: "#1d509d",
  clarity: "#156e43",
  deescalation: "#8a5a00",
  resolution: "#1d1e1c",
  grid: "#e2e6ef",
  axis: "#575856",
  ink: "#1d1e1c",
  surface: "#ffffff",
  border: "#e2e6ef",
} as const;
