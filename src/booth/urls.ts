const BOOTH_HOST = 'booth.pm';
export const BOOTH_ORIGIN = `https://${BOOTH_HOST}`;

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

// Subdomains of booth.pm that are BOOTH services, not shops.
const NON_SHOP_SUBDOMAINS = new Set(['www', 'accounts', 'manage', 'checkout', 'docs', 'help']);
const SHOP_HOST_PATTERN = /^([a-z0-9-]+)\.booth\.pm$/i;

/** Returns the shop subdomain when hostname is a shop page such as "someshop.booth.pm". */
export function getShopSubdomain(hostname: string): string | null {
  const subdomain = SHOP_HOST_PATTERN.exec(hostname)?.[1]?.toLowerCase();
  return subdomain && !NON_SHOP_SUBDOMAINS.has(subdomain) ? subdomain : null;
}

export const LIBRARY_URL = 'https://accounts.booth.pm/library';
// The same page the "最近見た商品" section links to as "もっと見る".
export const HISTORY_URL = 'https://booth.pm/history';

export const ORDERS_PATH = '/orders';
const ORDER_ID_PATTERN = /^\/orders\/(\d+)/;

export function orderDetailPath(id: number): string {
  return `${ORDERS_PATH}/${id}`;
}

export function orderListPath(page: number): string {
  return `${ORDERS_PATH}?page=${page}`;
}

export function orderIdText(href: string): string | null {
  return ORDER_ID_PATTERN.exec(href)?.[1] ?? null;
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

/** Wish counts of many items at once, as BOOTH requests them for each page of cards (observed 2026-12-29). */
export function wishCountsUrl(itemIds: readonly number[]): string {
  const parameters = new URLSearchParams(itemIds.map((id) => ['item_ids[]', String(id)]));
  return `https://accounts.booth.pm/wish_lists.json?${parameters}`;
}

export function shopItemPageUrl(subdomain: string, id: number): string {
  return `https://${subdomain}.booth.pm/items/${id}`;
}

/**
 * URL of an item page that the current page can fetch without crossing origins, or null.
 * booth.pm serves every item; a shop host serves only its own items.
 */
export function sameOriginItemPageUrl(
  id: number,
  itemShopSubdomain: string,
  location: { hostname: string; pathname: string },
): string | null {
  if (location.hostname === BOOTH_HOST) return itemPageUrl(id, getLanguage(location.pathname));
  const currentShop = getShopSubdomain(location.hostname);
  return currentShop !== null && currentShop === itemShopSubdomain.toLowerCase()
    ? shopItemPageUrl(currentShop, id)
    : null;
}
