import { LEGACY_CARD } from './selectors';
import { wishCountsUrl } from './urls';

// Shown in place of the number at exactly 0 (observed 2026-12-29: Japanese pages, and all other languages).
const ZERO_LABELS: ReadonlySet<string> = new Set(['スキ！', 'Love it !']);
const COUNT_PATTERN = /^(?:\d+|\d{1,3}(?:,\d{3})+)$/;
// A page of cards waits for its counts, so a stalled request must not hold it back for long.
const REQUEST_TIMEOUT = 5000;

/**
 * The wish count BOOTH shows on a card, or null while it is unknown. BOOTH renders the button only once
 * the counts have loaded, so an empty place for it means "not loaded" and never 0.
 */
export function readWishCount(cardElement: HTMLElement): number | null {
  const text = cardElement.querySelector(LEGACY_CARD.wishButton)?.textContent?.trim() ?? '';
  if (ZERO_LABELS.has(text)) return 0;
  if (!COUNT_PATTERN.test(text)) return null;
  const count = Number(text.replaceAll(',', ''));
  return Number.isSafeInteger(count) ? count : null;
}

/**
 * Wish counts by item id, from the request BOOTH itself makes once for every page of cards.
 * booth.pm pages may read it: the response allows their origin (observed 2026-12-29).
 */
export async function fetchWishCounts(itemIds: readonly number[]): Promise<Map<number, number>> {
  const response = await fetch(wishCountsUrl(itemIds), {
    credentials: 'include',
    headers: { Accept: 'application/json' },
    signal: AbortSignal.timeout(REQUEST_TIMEOUT),
  });
  if (!response.ok) throw new Error(`Failed to fetch wish counts: HTTP ${response.status}`);
  const { wishlists_counts: counts } = (await response.json()) as { wishlists_counts: Record<string, unknown> };
  const known = new Map<number, number>();
  for (const [id, count] of Object.entries(counts)) {
    if (typeof count === 'number' && Number.isSafeInteger(count) && count >= 0) known.set(Number(id), count);
  }
  return known;
}
