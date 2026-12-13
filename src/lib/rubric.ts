import type { CompetencyKey } from "@/lib/schemas";

/**
 * Rúbrica del evaluador (issue #9): qué significa cada nivel 0..4 por competencia.
 *
 * Antes solo se definían los extremos (0 y 4), lo que deja al modelo libre de
 * interpretar los niveles intermedios, justo donde caen las atenciones regulares.
 * Cada nivel describe conductas observables en la transcripción y se apoya en:
 * - FT-177, protocolo de atención en módulo (cliente incógnito): ítems P2.x.
 * - Manual de Servicio a la Ciudadanía v3: §1.3 competencias y §2.2 lenguaje claro.
 * (docs/insumos-hackaton-govtech.md)
 *
 * Las competencias se califican por separado: una atención puede ser clara (clarity)
 * y a la vez fría (empathy). Los niveles son conductas mínimas: para dar un nivel,
 * la atención debe cumplir su descripción.
 */
export interface CompetencyRubric {
  label: string;
  /** Fuentes oficiales de los criterios. */
  sources: string;
  /** Descripción de los niveles 0, 1, 2, 3 y 4, en ese orden. */
  levels: readonly [string, string, string, string, string];
}

export const RUBRIC: Record<CompetencyKey, CompetencyRubric> = {
  empathy: {
    label: "Empatía y trato digno (Contener)",
    sources:
      "Manual v3 §1.3 Empatía; FT-177 P2.2, P2.3, P2.7, P2.11; capacitaciones de accesibilidad y Lengua de Señas Colombiana",
    levels: [
      "Trato irrespetuoso, burlón o discriminatorio: descalifica o culpa al ciudadano, usa términos discriminatorios para referirse a personas (\"sordomudo\", \"invidente\", \"minusválido\", \"cieguito\"), ignora una necesidad diferencial que el ciudadano expresa, o hace un gesto apresurado evitando el contacto visual.",
      "Trato mecánico y frío: sin saludo ni reconocimiento de la persona, respuestas cortantes o despacha al ciudadano (\"Siguiente\"), aunque sin irrespeto explícito.",
      "Trato correcto pero neutro: no hay irrespeto y puede usar fórmulas de cortesía, pero no reconoce la emoción ni la situación particular del ciudadano. También es el máximo si usa diminutivos o apelativos que incomodan (\"abuelito\", \"mi reina\", P2.7), aunque sea con buena intención.",
      "Trato cálido: reconoce la emoción o la situación del ciudadano (\"entiendo que ya es la segunda vez\") y lo trata con respeto, idealmente por su nombre o como señor/señora (P2.11).",
      "Trato cálido y adaptado: además de reconocer la emoción, adapta la atención a la persona: enfoque diferencial cuando aplica (persona mayor, discapacidad, migrante, étnica, campesina), ajuste razonable, trato preferencial o postura abierta.",
    ],
  },
  clarity: {
    label: "Lenguaje claro e incluyente (Hacer)",
    sources: "Manual v3 §2.2 Lenguaje claro e incluyente y §1.3 Comunicación efectiva; FT-177 P2.4",
    levels: [
      "Incomprensible o sin información útil: toda la orientación está en jerga, legalismos o siglas sin explicar, o no dice qué hacer.",
      "Mayormente técnico o vago: el ciudadano pide aclaración y la respuesta sigue en jerga, o la información es tan general que no se puede usar (\"los documentos que acrediten la financiación\").",
      "Comprensible pero incompleto: se entiende lo esencial, pero mezcla términos técnicos sin explicar o falta un dato clave (qué, dónde o cuándo).",
      "Claro: palabras cotidianas, voz activa y datos concretos (qué documento, dónde y cuándo), con algún detalle menor sin pulir.",
      "Cristalino: pasos simples y ordenados, explica con palabras cotidianas cualquier término especializado y, cuando ayuda, se apoya en un recurso (por escrito, guía o señalando los pasos).",
    ],
  },
  deescalation: {
    label: "Manejo de tensión (Reaccionar)",
    sources: "Manual v3 §1.3 Resolución de conflictos; FT-177 P2.3, P2.6",
    levels: [
      "Escala el conflicto: discute, responde con sarcasmo o reproches, se pone a la defensiva o culpa al ciudadano o a otra área.",
      "Aumenta la tensión sin discutir: impaciencia visible, apura o corta al ciudadano mientras expresa malestar, o minimiza su queja.",
      "No maneja la tensión: responde sin reconocer el malestar ni agravarlo (trato mecánico), o no hubo tensión que manejar.",
      "Reduce la tensión: reconoce el malestar sin ponerse a la defensiva y mantiene la calma (baja el tono, ofrece asiento).",
      "Transforma la tensión en colaboración: valida la emoción, se hace cargo del caso (\"yo lo atiendo aquí mismo\") y logra que el ciudadano coopere; incluye pausa o relevo respetuoso sin culpar al ciudadano.",
    ],
  },
  resolution: {
    label: "Orientación y confirmación P2.9 (Solucionar)",
    sources: "FT-177 P2.9, P2.10, P2.13; Manual v3 §1.3 Orientación a la ciudadanía",
    levels: [
      "Devuelve sin ruta: niega la atención, dice que \"no es acá\" sin indicar a dónde ir, o deja al ciudadano sin ningún siguiente paso.",
      "Ruta incierta o inutilizable: remite sin verificar a quién le corresponde (\"yo creo que es en…\", \"pregunte allá\") o da una indicación tan general que no permite actuar.",
      "Ruta concreta sin confirmación: dice qué hacer y dónde o cuándo, pero no confirma con el ciudadano que la información quedó clara (P2.9 no se cumple).",
      "Ruta concreta con confirmación formal: pregunta si quedó claro con una pregunta cerrada (\"¿le quedó claro?\") sin verificar activamente la comprensión; o la solicitud queda pendiente y falta decir el plazo o el canal de seguimiento (P2.10).",
      "Ruta completa y comprensión verificada: dice qué, dónde y cuándo (y, si la solicitud queda pendiente, el plazo y el canal de seguimiento, P2.10), y verifica activamente que el ciudadano entendió (le pide repetir con sus palabras, repasan juntos o confirma paso a paso). P2.9 cumplido.",
    ],
  },
};

/** Texto de la rúbrica para el prompt del evaluador. */
export function formatRubricForPrompt(): string {
  return (Object.keys(RUBRIC) as CompetencyKey[])
    .map((key) => {
      const { label, sources, levels } = RUBRIC[key];
      const lines = levels.map((text, level) => `  ${level}: ${text}`).join("\n");
      return `- ${key}: ${label} [${sources}]\n${lines}`;
    })
    .join("\n");
}
