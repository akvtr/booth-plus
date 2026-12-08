import { applyMessageLanguage } from '@/src/features/forceEnglish';
import { extractLibraryItemIds, getLibrarySectionKind } from '@/src/features/ownedItems/librarySync';
import { mountLibrarySyncBar } from '@/src/features/ownedItems/librarySyncBar';
import { ownedItemsItem } from '@/src/storage/items';
import { addOwnedIds } from '@/src/storage/ownedItems';
import '@/src/ui/tokens.css';

export default defineContentScript({
  matches: ['*://accounts.booth.pm/library*'],
  runAt: 'document_idle',
  async main(context) {
    await applyMessageLanguage(document);
    // Passive collection: whatever library page the user opens is recorded without extra requests.
    const kind = getLibrarySectionKind(location.pathname);
    const idsOnPage = extractLibraryItemIds(document);
    if (kind && idsOnPage.length > 0) {
      await ownedItemsItem.setValue(addOwnedIds(await ownedItemsItem.getValue(), kind, idsOnPage));
    }
    context.onInvalidated(mountLibrarySyncBar());
  },
});
