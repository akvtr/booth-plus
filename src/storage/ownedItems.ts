import type { OwnedItems, OwnedKind } from './items';
import { mergeIds } from './idList';

// When an item is in several sections, the strongest form of ownership wins the label.
const KIND_PRIORITY: readonly OwnedKind[] = ['bought', 'gift', 'free'];

export function addOwnedIds(owned: OwnedItems, kind: OwnedKind, ids: Iterable<number>): OwnedItems {
  return { ...owned, [kind]: mergeIds(owned[kind], ids) };
}

/** Builds id -> kind, resolving items present in several sections by priority. */
export function indexOwnedItems(owned: OwnedItems): Map<number, OwnedKind> {
  const index = new Map<number, OwnedKind>();
  for (const kind of KIND_PRIORITY) {
    for (const id of owned[kind]) {
      if (!index.has(id)) index.set(id, kind);
    }
  }
  return index;
}

export function countOwnedItems(owned: OwnedItems): number {
  return indexOwnedItems(owned).size;
}
