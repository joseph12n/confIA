/**
 * Radix Icons no incluye micrófono. Estos dos SVG siguen su misma retícula
 * (15×15, trazo de 1px en currentColor) para no mezclar estilos de iconos.
 */

export interface BoothIconProps {
  className?: string;
}

export function MicIcon({ className }: BoothIconProps) {
  return (
    <svg
      viewBox="0 0 15 15"
      fill="none"
      className={className}
      aria-hidden="true"
      focusable="false"
    >
      <path
        d="M7.5 1.75a2 2 0 0 0-2 2v3.5a2 2 0 0 0 4 0V3.75a2 2 0 0 0-2-2Z"
        stroke="currentColor"
      />
      <path
        d="M3.75 7.25a3.75 3.75 0 0 0 7.5 0M7.5 11v2.25M5.5 13.25h4"
        stroke="currentColor"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function MicOffIcon({ className }: BoothIconProps) {
  return (
    <svg
      viewBox="0 0 15 15"
      fill="none"
      className={className}
      aria-hidden="true"
      focusable="false"
    >
      <path
        d="M7.5 1.75a2 2 0 0 0-2 2v3.5a2 2 0 0 0 4 0V3.75a2 2 0 0 0-2-2Z"
        stroke="currentColor"
      />
      <path
        d="M3.75 7.25a3.75 3.75 0 0 0 7.5 0M7.5 11v2.25M5.5 13.25h4"
        stroke="currentColor"
        strokeLinecap="round"
      />
      <path d="M2 2l11 11" stroke="currentColor" strokeLinecap="round" />
    </svg>
  );
}
