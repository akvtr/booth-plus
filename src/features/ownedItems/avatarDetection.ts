import { AVATAR_CATEGORY_ID, ItemNotFoundError, type ItemJson } from '@/src/booth/itemJson';
import type { AvatarSummary } from '@/src/storage/items';
import { LIBRARY_REQUEST_INTERVAL_MS } from './librarySync';

export interface AvatarCheckDependencies {
  fetchItem: (id: number) => Promise<ItemJson>;
  saveResult: (id: number, result: AvatarSummary | null) => Promise<void>;
  wait: (milliseconds: number) => Promise<void>;
  onProgress?: (checkedCount: number, totalCount: number) => void;
}

/**
 * Looks up the category of each item and records whether it is an avatar.
 * Results are saved one by one so leaving the page midway keeps the progress for the next sync.
 */
export async function checkOwnedAvatars(ids: readonly number[], dependencies: AvatarCheckDependencies): Promise<void> {
  for (const [index, id] of ids.entries()) {
    if (index > 0) await dependencies.wait(LIBRARY_REQUEST_INTERVAL_MS);
    try {
      const item = await dependencies.fetchItem(id);
      await dependencies.saveResult(id, item.category.id === AVATAR_CATEGORY_ID ? { id, name: item.name } : null);
    } catch (error) {
      // A deleted item can never be checked; anything else is left unchecked for the next sync to retry.
      if (error instanceof ItemNotFoundError) await dependencies.saveResult(id, null);
    }
    dependencies.onProgress?.(index + 1, ids.length);
  }
}
