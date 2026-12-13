const MIN_PROTOCOL_CHARS = 30;
const MIN_WORDS_COUNT = 5;
const MAX_SINGLE_WORD_LENGTH = 30;
const MAX_PLAUSIBLE_WORD_LENGTH = 26;
const MIN_VOWEL_RATIO = 0.2;
const MAX_VOWEL_RATIO = 0.78;
const MIN_PLAUSIBLE_WORD_SHARE = 0.55;

const VOWEL_PATTERN = /[aeiouáéíóúü]/i;
const CONSONANT_CLUSTER_PATTERN = /[^aeiouáéíóúü]{5,}/i;
const SPAM_REPEAT_PATTERN = /(.)\1{4,}/u;

export const PROTOCOL_COHERENCE_ERROR =
  "El texto no parece un escenario o protocolo coherente. Escribe palabras reales que describan un trámite o caso ciudadano (sin caracteres al azar).";

export type TextValidationResult =
  | { readonly valid: true }
  | { readonly valid: false; readonly reason: string };

function isPlausibleWord(word: string): boolean {
  if (word.length > MAX_PLAUSIBLE_WORD_LENGTH) return false;
  if (!VOWEL_PATTERN.test(word)) return false;
  if (CONSONANT_CLUSTER_PATTERN.test(word)) return false;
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
