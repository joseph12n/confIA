export const FIRECRAWL_MAX_CHARS = 7000;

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

/**
 * Stub Hora 0-1 (Issue Juan Manuel): conectar `POST https://api.firecrawl.dev/v1/scrape`
 * con `{ url, formats: ["markdown"], onlyMainContent: true }` y recortar a 7,000 chars.
 */
export async function scrapeOfficialUrl(url: string): Promise<string | null> {
  void url;
  if (!isFirecrawlConfigured()) return null;
  return null;
}
