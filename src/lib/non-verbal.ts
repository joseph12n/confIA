/**
 * Catálogo único de acciones físicas / lenguaje no verbal y guion de relevo respetuoso.
 * Alineado con docs/insumos-hackaton-govtech.md §1.2 y §1.3 (Lenguaje No Verbal,
 * Inteligencia emocional y Autocuidado / Primeros auxilios psicológicos) y Manual v3.
 */

export const NON_VERBAL_ACTION_IDS = [
  "open_posture_eye_contact",
  "calm_tone_offer_seat",
  "point_steps_written_guide",
  "rushed_gesture_look_screen",
  "respectful_handoff_pause",
] as const;

export type NonVerbalActionId = (typeof NON_VERBAL_ACTION_IDS)[number];

export interface NonVerbalActionMeta {
  id: NonVerbalActionId;
  label: string;
  shortBadge: string;
  valence: "positive" | "negative";
  axis: string;
  promptCue: string;
}

export const NON_VERBAL_ACTIONS: Record<NonVerbalActionId, NonVerbalActionMeta> = {
  open_posture_eye_contact: {
    id: "open_posture_eye_contact",
    label: "Postura abierta y contacto visual",
    shortBadge: "Postura abierta",
    valence: "positive",
    axis: "Contener",
    promptCue: "Postura abierta, mirada atenta y cercanía respetuosa",
  },
  calm_tone_offer_seat: {
    id: "calm_tone_offer_seat",
    label: "Bajar el tono y ofrecer asiento",
    shortBadge: "Tono sereno / asiento",
    valence: "positive",
    axis: "Reaccionar",
    promptCue: "Baja el volumen de la voz con serenidad e invita al ciudadano a tomar asiento",
  },
  point_steps_written_guide: {
    id: "point_steps_written_guide",
    label: "Señalar pasos en papel o guía",
    shortBadge: "Guía paso a paso",
    valence: "positive",
    axis: "Hacer / Solucionar",
    promptCue:
      "Señala con calma los pasos exactos en un papel o guía escrita para facilitar la comprensión",
  },
  rushed_gesture_look_screen: {
    id: "rushed_gesture_look_screen",
    label: "Gesto apresurado / mirar pantalla",
    shortBadge: "Gesto apresurado",
    valence: "negative",
    axis: "Contener",
    promptCue:
      "Hace un gesto apresurado y mira la pantalla evitando el contacto visual con el ciudadano",
  },
  respectful_handoff_pause: {
    id: "respectful_handoff_pause",
    label: "Pausa y relevo respetuoso",
    shortBadge: "Pausa / relevo respetuoso",
    valence: "positive",
    axis: "Reaccionar",
    promptCue:
      "Toma una pausa breve de regulación emocional y gestiona un relevo respetuoso sin culpar al ciudadano",
  },
};

export const TURN_SELECTOR_ACTIONS: NonVerbalActionMeta[] = [
  NON_VERBAL_ACTIONS.open_posture_eye_contact,
  NON_VERBAL_ACTIONS.calm_tone_offer_seat,
  NON_VERBAL_ACTIONS.point_steps_written_guide,
  NON_VERBAL_ACTIONS.rushed_gesture_look_screen,
];

export function getNonVerbalActionMeta(
  id: NonVerbalActionId | null | undefined
): NonVerbalActionMeta | null {
  if (!id) return null;
  return NON_VERBAL_ACTIONS[id] ?? null;
}

export const RESPECTFUL_HANDOFF_SCRIPT =
  "Disculpe un segundo, quiero asegurarme de darle una orientación completa y sin errores. Voy a pedir apoyo a mi supervisor aquí mismo para continuar su caso sin que pierda el turno.";
