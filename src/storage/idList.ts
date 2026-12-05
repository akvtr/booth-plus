// Bounds storage use; the oldest seen ids are the least useful to keep.
export const MAX_SEEN_ITEM_IDS = 5000;

/** Moves id to the end (most recent) and drops the oldest entries beyond maxSize. */
export function touchRecentId(ids: readonly number[], id: number, maxSize: number): number[] {
  const next = ids.filter((existing) => existing !== id);
  next.push(id);
  return next.length > maxSize ? next.slice(next.length - maxSize) : next;
}

/** Union of existing and added ids, preserving existing order. */
export function mergeIds(ids: readonly number[], added: Iterable<number>): number[] {
  const merged = new Set(ids);
  for (const id of added) merged.add(id);
  return [...merged];
}
