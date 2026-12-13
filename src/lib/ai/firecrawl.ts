export const FIRECRAWL_MAX_CHARS = 7000;

const FIRECRAWL_ENDPOINT = "https://api.firecrawl.dev/v2/scrape";
const FIRECRAWL_TIMEOUT_MS = 10_000;

export function isFirecrawlConfigured(): boolean {
  return Boolean(process.env.FIRECRAWL_API_KEY && process.env.FIRECRAWL_API_KEY.trim().length > 0);
}

export function truncateOfficialContent(content: string): string {
  const normalized = content.replace(/\s+/g, " ").trim();
  if (normalized.length <= FIRECRAWL_MAX_CHARS) {
    return normalized;
  }
  return normalized.slice(0, FIRECRAWL_MAX_CHARS);
}

interface FirecrawlScrapeResponse {
  success?: boolean;
  data?: {
    markdown?: string;
  };
}

function describeFailure(err: unknown): string {
  if (err instanceof Error) {
    return `${err.name}: ${err.message.replace(/\s+/g, " ").slice(0, 200)}`;
  }
  return String(err).slice(0, 200);
}

/**
 * Scrape puntual de una URL oficial vía Firecrawl (#6): toma el markdown del
 * contenido principal y lo recorta a 7.000 caracteres, que es lo que consume el
 * generador de escenarios.
 *
 * Un solo intento a propósito: `/api/scenarios/generate` tiene `maxDuration = 30`
 * y todavía debe llamar a Gemini (hasta 2 × 12 s), así que reintentar aquí puede
 * tumbar la función completa. Cualquier fallo devuelve `null` para que la ruta
 * caiga al modo texto o al borrador mock.
 */
export async function scrapeOfficialUrl(url: string): Promise<string | null> {
  if (!isFirecrawlConfigured()) {
    return null;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FIRECRAWL_TIMEOUT_MS);

  try {
    const response = await fetch(FIRECRAWL_ENDPOINT, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${process.env.FIRECRAWL_API_KEY!.trim()}`,
      },
      signal: controller.signal,
      body: JSON.stringify({
        url,
        formats: ["markdown"],
        onlyMainContent: true,
      }),
    });

    if (!response.ok) {
      console.error(
        `[firecrawl] HTTP ${response.status}: no se pudo scrapear la URL oficial.`
      );
      return null;
    }

    const data = (await response.json()) as FirecrawlScrapeResponse;
    const markdown = data.data?.markdown ?? "";
    if (data.success === false || !markdown.trim()) {
      console.error("[firecrawl] La respuesta no trae markdown utilizable.");
      return null;
    }

    return truncateOfficialContent(markdown);
  } catch (err) {
    // El abort lo decide la señal, no el tipo de error que lance `fetch`.
    const cause = controller.signal.aborted
      ? `timeout de ${FIRECRAWL_TIMEOUT_MS / 1000}s`
      : describeFailure(err);
    console.error(`[firecrawl] Falló el scrape: ${cause}`);
    return null;
  } finally {
    clearTimeout(timer);
  }
}
