export const DEFAULT_SITE_URL = "http://localhost:3000";

/**
 * Resolves the canonical public application URL safely for Next.js metadata,
 * sitemap.xml, and robots.txt without throwing during static prerendering.
 */
export function getSiteUrl(
  rawUrl: string | undefined = process.env.NEXT_PUBLIC_APP_URL,
): URL {
  const candidate = rawUrl?.trim();
  if (candidate) {
    try {
      return new URL(candidate);
    } catch {
      return new URL(DEFAULT_SITE_URL);
    }
  }
  return new URL(DEFAULT_SITE_URL);
}

export function getSiteUrlOrigin(
  rawUrl: string | undefined = process.env.NEXT_PUBLIC_APP_URL,
): string {
  return getSiteUrl(rawUrl).origin;
}
