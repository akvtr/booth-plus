export const BOOTH_ORIGIN = 'https://booth.pm';

const DEFAULT_LANGUAGE = 'ja';
const SUPPORTED_LANGUAGES = ['ja', 'en', 'ko', 'zh-cn', 'zh-tw'] as const;
// Matches both booth.pm/{lang}/items/{id} and {shop}.booth.pm/items/{id}.
const ITEM_PATH_PATTERN = /\/items\/(\d+)(?:[/?#.]|$)/;

export type BoothLanguage = (typeof SUPPORTED_LANGUAGES)[number];

export function getLanguage(pathname: string): BoothLanguage {
  const firstSegment = pathname.split('/')[1] ?? '';
  return (SUPPORTED_LANGUAGES as readonly string[]).includes(firstSegment)
    ? (firstSegment as BoothLanguage)
    : DEFAULT_LANGUAGE;
}

export function parseItemId(url: string): number | null {
  let pathname: string;
  try {
    pathname = new URL(url, BOOTH_ORIGIN).pathname;
  } catch {
    return null;
  }
  const match = ITEM_PATH_PATTERN.exec(pathname);
  return match ? Number(match[1]) : null;
}

export function shopUrl(subdomain: string): string {
  return `https://${subdomain}.booth.pm/`;
}

export function itemPageUrl(id: number, language: BoothLanguage = DEFAULT_LANGUAGE): string {
  return `${BOOTH_ORIGIN}/${language}/items/${id}`;
}

export function itemJsonUrl(id: number, language: BoothLanguage = DEFAULT_LANGUAGE): string {
  return `${itemPageUrl(id, language)}.json`;
}
