const MIN_PROTOCOL_CHARS = 30;
const MIN_WORDS_COUNT = 5;
const MIN_UNIQUE_WORDS_COUNT = 4;
const MAX_SINGLE_WORD_LENGTH = 30;
const MAX_PLAUSIBLE_WORD_LENGTH = 26;
const MIN_VOWEL_RATIO = 0.2;
const MAX_VOWEL_RATIO = 0.78;
const MIN_PLAUSIBLE_WORD_SHARE = 0.65;
const MIN_ANCHOR_HITS = 2;
const MIN_ANCHOR_SHARE = 0.12;

const VOWEL_PATTERN = /[aeiouáéíóúü]/i;
const CONSONANT_CLUSTER_PATTERN = /[^aeiouáéíóúü]{5,}/i;
const SPAM_REPEAT_PATTERN = /(.)\1{4,}/u;
const SYLLABLE_REPEAT_PATTERN = /^([a-zñ]{2,4})\1+$/i;
const QWERTY_ROW_SEQUENCE_PATTERN =
  /asdf|sdfg|dfgh|fghj|ghjk|hjkl|qwer|wert|erty|rtyu|tyui|yuio|uiop|zxcv|xcvb|cvbn|vbnm/;

const SPANISH_ANCHOR_WORDS = new Set<string>([
  "el", "la", "los", "las", "un", "una", "unos", "unas",
  "de", "del", "en", "al", "por", "para", "con", "sin", "sobre", "entre",
  "hacia", "hasta", "desde", "ante", "bajo", "segun",
  "que", "cual", "quien", "como", "cuando", "donde", "porque", "pero",
  "sino", "aunque", "mientras", "si", "no", "ni",
  "se", "me", "te", "le", "les", "lo", "nos", "su", "sus", "mi", "mis", "tu", "tus",
  "este", "esta", "estos", "estas", "ese", "esa", "esos", "esas", "eso", "esto",
  "mas", "menos", "muy", "todo", "toda", "todos", "todas",
  "otro", "otra", "otros", "otras", "cada", "algun", "alguna",
  "es", "son", "fue", "ser", "estan", "estar", "hay", "tiene", "tienen", "tener",
  "debe", "deben", "puede", "pueden", "hace", "hacer", "requiere", "necesita",
  "pide", "solicita", "llega", "viene", "quiere", "dice", "explica", "confirma",
  "protocolo", "tramite", "tramites", "atencion", "servicio", "ciudadano",
  "ciudadana", "ciudadania", "servidor", "entidad", "ventanilla", "linea",
  "turno", "pqrs", "cita", "subsidio", "cedula", "documento", "documentos",
  "solicitud", "queja", "reclamo", "orientacion", "saludar", "explicar",
  "confirmar", "escuchar", "verificar", "radicar", "entregar", "resolver",
  "responder", "manual", "directiva", "bogota", "cade", "supercade",
  "alcaldia", "secretaria", "habitat", "sisben", "persona", "personas",
  "usuario", "usuaria", "vecino", "vecina", "mayor", "mayores", "requisitos",
  "paso", "pasos", "claro", "clara", "comprension", "formulario",
  "presencial", "virtual", "telefonica",
]);

export const PROTOCOL_COHERENCE_ERROR =
  "El texto no parece un escenario o protocolo coherente. Escribe palabras reales que describan un trámite o caso ciudadano (sin caracteres al azar).";

export type TextValidationResult =
  | { readonly valid: true }
  | { readonly valid: false; readonly reason: string };

function normalizeToken(word: string): string {
  return word
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

function isPlausibleWord(word: string): boolean {
  if (word.length > MAX_PLAUSIBLE_WORD_LENGTH) return false;
  if (!VOWEL_PATTERN.test(word)) return false;
  if (CONSONANT_CLUSTER_PATTERN.test(word)) return false;
  const normalized = normalizeToken(word);
  if (normalized.length >= 6 && SYLLABLE_REPEAT_PATTERN.test(normalized)) {
    return false;
  }
  if (QWERTY_ROW_SEQUENCE_PATTERN.test(normalized)) {
    return false;
  }
  return true;
}

function hasValidVowelDistribution(lettersOnly: string): boolean {
  if (!lettersOnly) return false;
  const vowelMatches = lettersOnly.match(/[aeiouáéíóúü]/gi) ?? [];
  const ratio = vowelMatches.length / lettersOnly.length;
  return ratio >= MIN_VOWEL_RATIO && ratio <= MAX_VOWEL_RATIO;
}

/**
 * Valida que el texto de protocolo o caso libre tenga estructura de palabras reales
 * en español (bloquea teclas aleatorias tipo `testakjhsd...` o spam repetido sin
 * limitar casos creativos).
 */
export function validateProtocolText(rawText: string): TextValidationResult {
  const trimmed = rawText.trim();
  if (trimmed.length < MIN_PROTOCOL_CHARS) {
    return {
      valid: false,
      reason: "Pega al menos 30 caracteres del protocolo cuando sourceType es 'text'.",
    };
  }

  if (SPAM_REPEAT_PATTERN.test(trimmed)) {
    return { valid: false, reason: PROTOCOL_COHERENCE_ERROR };
  }

  const allTokens = trimmed.match(/\p{L}+/gu) ?? [];
  if (allTokens.some((token) => token.length > MAX_SINGLE_WORD_LENGTH)) {
    return { valid: false, reason: PROTOCOL_COHERENCE_ERROR };
  }

  const words = allTokens.filter((token) => token.length >= 2);
  if (words.length < MIN_WORDS_COUNT) {
    return { valid: false, reason: PROTOCOL_COHERENCE_ERROR };
  }

  const normalizedWords = words.map(normalizeToken);
  const uniqueCount = new Set(normalizedWords).size;
  const minDiversityRatio = words.length <= 25 ? 0.45 : 0.25;
  if (
    uniqueCount < MIN_UNIQUE_WORDS_COUNT ||
    uniqueCount / words.length < minDiversityRatio
  ) {
    return { valid: false, reason: PROTOCOL_COHERENCE_ERROR };
  }

  const anchorHits = normalizedWords.filter((token) =>
    SPANISH_ANCHOR_WORDS.has(token)
  ).length;
  if (
    anchorHits < MIN_ANCHOR_HITS ||
    anchorHits / words.length < MIN_ANCHOR_SHARE
  ) {
    return { valid: false, reason: PROTOCOL_COHERENCE_ERROR };
  }

  const lettersJoined = allTokens.join("");
  if (!hasValidVowelDistribution(lettersJoined)) {
    return { valid: false, reason: PROTOCOL_COHERENCE_ERROR };
  }

  const substantives = allTokens.filter((token) => token.length >= 3);
  if (substantives.length === 0) {
    return { valid: false, reason: PROTOCOL_COHERENCE_ERROR };
  }

  const plausibleCount = substantives.filter(isPlausibleWord).length;
  if (plausibleCount / substantives.length < MIN_PLAUSIBLE_WORD_SHARE) {
    return { valid: false, reason: PROTOCOL_COHERENCE_ERROR };
  }

  return { valid: true };
}
