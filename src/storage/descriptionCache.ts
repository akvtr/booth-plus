import type { DescriptionNumbersEntry } from './items';

const MILLISECONDS_PER_DAY = 24 * 60 * 60 * 1000;
// Sellers add newly supported avatars over time; a week keeps requests low while catching up.
export const DESCRIPTION_CACHE_TTL_MS = 7 * MILLISECONDS_PER_DAY;
// Bounds storage use; the least recently fetched entries are the least likely to be shown again.
export const MAX_DESCRIPTION_CACHE_ENTRIES = 3000;

type DescriptionCache = Record<string, DescriptionNumbersEntry>;

export function getFreshNumbers(cache: DescriptionCache, id: number, now: number): number[] | null {
  const entry = cache[String(id)];
  return entry && now - entry.fetchedAt < DESCRIPTION_CACHE_TTL_MS ? entry.numbers : null;
}

/** Adds an entry, dropping expired ones and the oldest beyond the size limit. */
export function putDescriptionNumbers(
  cache: DescriptionCache,
  id: number,
  numbers: number[],
  now: number,
): DescriptionCache {
  const next: DescriptionCache = { ...cache, [id]: { numbers, fetchedAt: now } };
  const entries = Object.entries(next)
    .filter(([, entry]) => now - entry.fetchedAt < DESCRIPTION_CACHE_TTL_MS)
    .sort(([, a], [, b]) => b.fetchedAt - a.fetchedAt)
    .slice(0, MAX_DESCRIPTION_CACHE_ENTRIES);
  return Object.fromEntries(entries);
}
