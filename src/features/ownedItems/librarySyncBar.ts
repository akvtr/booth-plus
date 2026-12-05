import { fetchItemJson } from '@/src/booth/itemJson';
import { LIBRARY } from '@/src/booth/selectors';
import { avatarCheckResultsItem, librarySyncedAtItem, ownedItemsItem, type AvatarSummary } from '@/src/storage/items';
import { findUncheckedIds, listDetectedAvatars } from '@/src/storage/ownedAvatars';
import { countOwnedItems } from '@/src/storage/ownedItems';
import { MESSAGES } from '@/src/ui/messages';
import {
  fetchLibraryDocument,
  LibrarySignInRequiredError,
  syncLibrary,
} from './librarySync';
import { checkOwnedAvatars } from './avatarDetection';
import styles from './librarySyncBar.css?inline';

const HOST_TAG = 'booth-plus-library-sync';

const wait = (milliseconds: number) => new Promise<void>((resolve) => setTimeout(resolve, milliseconds));

async function saveAvatarCheckResult(id: number, result: AvatarSummary | null): Promise<void> {
  const results = await avatarCheckResultsItem.getValue();
  await avatarCheckResultsItem.setValue({ ...results, [id]: result });
}

/** Shows the recorded owned-item count and a button that re-reads the whole library. */
export function mountLibrarySyncBar(): () => void {
  const host = document.createElement(HOST_TAG);
  const shadow = host.attachShadow({ mode: 'open' });
  const style = document.createElement('style');
  style.textContent = styles;
  const bar = document.createElement('div');
  bar.className = 'bar';
  const mark = document.createElement('span');
  mark.className = 'mark';
  mark.textContent = MESSAGES.brandMark;
  const status = document.createElement('span');
  status.className = 'status';
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = MESSAGES.syncLibrary;
  bar.append(mark, status, button);
  shadow.append(style, bar);

  async function showSummary(): Promise<void> {
    const [owned, syncedAt, checkResults] = await Promise.all([
      ownedItemsItem.getValue(),
      librarySyncedAtItem.getValue(),
      avatarCheckResultsItem.getValue(),
    ]);
    status.classList.remove('error');
    status.textContent =
      MESSAGES.ownedSummary(countOwnedItems(owned), syncedAt === null ? null : new Date(syncedAt)) +
      MESSAGES.detectedAvatarSummary(listDetectedAvatars(owned, checkResults).length);
  }

  button.addEventListener('click', async () => {
    button.disabled = true;
    status.classList.remove('error');
    try {
      const owned = await syncLibrary({
        fetchDocument: fetchLibraryDocument,
        wait,
        onProgress: ({ page, foundCount }) => {
          status.textContent = MESSAGES.syncProgress(page, foundCount);
        },
      });
      // A full sync is authoritative, so it replaces what was collected page by page.
      await ownedItemsItem.setValue(owned);
      await librarySyncedAtItem.setValue(Date.now());
      // Only items never checked before are fetched, so repeated syncs stay cheap.
      await checkOwnedAvatars(findUncheckedIds(owned, await avatarCheckResultsItem.getValue()), {
        fetchItem: (id) => fetchItemJson(id),
        saveResult: saveAvatarCheckResult,
        wait,
        onProgress: (checkedCount, totalCount) => {
          status.textContent = MESSAGES.avatarCheckProgress(checkedCount, totalCount);
        },
      });
      await showSummary();
    } catch (error) {
      status.classList.add('error');
      status.textContent =
        error instanceof LibrarySignInRequiredError ? MESSAGES.syncSignInRequired : MESSAGES.syncFailed;
    } finally {
      button.disabled = false;
    }
  });

  const sectionNav = document.querySelector(LIBRARY.sectionNav);
  if (sectionNav) sectionNav.after(host);
  else document.body.prepend(host);
  void showSummary();

  return () => host.remove();
}
