import { LIBRARY } from '@/src/booth/selectors';
import { detectedAvatarsItem, librarySyncedAtItem, ownedItemsItem } from '@/src/storage/items';
import { countOwnedItems } from '@/src/storage/ownedItems';
import { MESSAGES } from '@/src/ui/messages';
import {
  fetchLibraryDocument,
  LibrarySignInRequiredError,
  syncLibrary,
} from './librarySync';
import styles from './librarySyncBar.css?inline';

const HOST_TAG = 'booth-plus-library-sync';

const wait = (milliseconds: number) => new Promise<void>((resolve) => setTimeout(resolve, milliseconds));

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
    const [owned, syncedAt, avatars] = await Promise.all([
      ownedItemsItem.getValue(),
      librarySyncedAtItem.getValue(),
      detectedAvatarsItem.getValue(),
    ]);
    status.classList.remove('error');
    status.textContent =
      MESSAGES.ownedSummary(countOwnedItems(owned), syncedAt === null ? null : new Date(syncedAt)) +
      MESSAGES.detectedAvatarSummary(avatars.length);
  }

  button.addEventListener('click', async () => {
    button.disabled = true;
    status.classList.remove('error');
    try {
      const { owned, avatars } = await syncLibrary({
        fetchDocument: fetchLibraryDocument,
        wait,
        onProgress: ({ page, foundCount }) => {
          status.textContent = MESSAGES.syncProgress(page, foundCount);
        },
      });
      // A full sync is authoritative, so it replaces what was collected page by page.
      await ownedItemsItem.setValue(owned);
      await detectedAvatarsItem.setValue(avatars);
      await librarySyncedAtItem.setValue(Date.now());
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
