import { parseItemId } from '@/src/booth/urls';
import { MAX_SEEN_ITEM_IDS, touchRecentId } from '@/src/storage/idList';
import { seenItemIdsItem } from '@/src/storage/items';

/** Records the item of the current page (booth.pm/{lang}/items/{id} or {shop}.booth.pm/items/{id}) as seen. */
export async function recordSeenItem(url: string): Promise<void> {
  const id = parseItemId(url);
  if (id === null) return;
  await seenItemIdsItem.setValue(touchRecentId(await seenItemIdsItem.getValue(), id, MAX_SEEN_ITEM_IDS));
}
