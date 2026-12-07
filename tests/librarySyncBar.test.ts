import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { fakeBrowser } from 'wxt/testing/fake-browser';
import { LibrarySignInRequiredError, syncLibrary } from '@/src/features/ownedItems/librarySync';
import { mountLibrarySyncBar } from '@/src/features/ownedItems/librarySyncBar';
import { detectedAvatarsItem, librarySyncedAtItem, ownedItemsItem } from '@/src/storage/items';

// The bar's own logic is under test; walking the library pages is covered in librarySync.test.ts.
vi.mock('@/src/features/ownedItems/librarySync', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/src/features/ownedItems/librarySync')>()),
  syncLibrary: vi.fn(),
}));

const flush = async () => {
  for (let i = 0; i < 5; i++) await new Promise((resolve) => setTimeout(resolve, 0));
};

const SYNCED_AT = Date.UTC(2026, 11, 5);
const REMEMBERED_OWNED = { bought: [1, 2], gift: [3], free: [] };
const REMEMBERED_AVATARS = [{ id: 10, name: 'Avatar' }];

let unmount: () => void = () => {};

beforeEach(() => {
  fakeBrowser.reset();
  vi.mocked(syncLibrary).mockReset();
});
afterEach(() => {
  unmount();
  document.body.innerHTML = '';
});

const shadow = () => document.querySelector('booth-plus-library-sync')!.shadowRoot!;
const status = () => shadow().querySelector('.status')!;
const syncButton = () => shadow().querySelector<HTMLButtonElement>('button')!;

async function remember(): Promise<void> {
  await ownedItemsItem.setValue(REMEMBERED_OWNED);
  await detectedAvatarsItem.setValue(REMEMBERED_AVATARS);
  await librarySyncedAtItem.setValue(SYNCED_AT);
}

async function clickSync(): Promise<void> {
  syncButton().click();
  await flush();
}

it('says the library was never synced', async () => {
  unmount = mountLibrarySyncBar();
  await flush();
  expect(status().textContent).toBe('購入・受取・取得済み 0 件を記録中(未同期) / 所持アバター 0 体');
});

it('counts the remembered items and avatars', async () => {
  await remember();
  unmount = mountLibrarySyncBar();
  await flush();
  expect(status().textContent).toMatch(/^購入・受取・取得済み 3 件を記録中\(最終同期: .+\) \/ 所持アバター 1 体$/);
});

it('sits below the section tabs, or at the top without them, until unmounted', () => {
  document.body.innerHTML = '<nav class="ui-segmented-tablet-nav"></nav><main></main>';
  unmount = mountLibrarySyncBar();
  expect(document.querySelector('nav')!.nextElementSibling!.tagName).toBe('BOOTH-PLUS-LIBRARY-SYNC');
  unmount();
  expect(document.querySelector('booth-plus-library-sync')).toBeNull();

  document.body.innerHTML = '<main></main>';
  unmount = mountLibrarySyncBar();
  expect(document.body.firstElementChild!.tagName).toBe('BOOTH-PLUS-LIBRARY-SYNC');
});

it('replaces the owned items and avatars with a full sync', async () => {
  await remember();
  vi.mocked(syncLibrary).mockResolvedValueOnce({
    owned: { bought: [5], gift: [], free: [6] },
    avatars: [{ id: 20, name: 'Other' }],
  });
  unmount = mountLibrarySyncBar();
  await flush();

  await clickSync();
  expect(await ownedItemsItem.getValue()).toEqual({ bought: [5], gift: [], free: [6] });
  expect(await detectedAvatarsItem.getValue()).toEqual([{ id: 20, name: 'Other' }]);
  expect(await librarySyncedAtItem.getValue()).toBeGreaterThan(SYNCED_AT);
  expect(status().textContent).toContain('購入・受取・取得済み 2 件');
  expect(syncButton().disabled).toBe(false);
});

it('reports progress and keeps the button disabled while syncing', async () => {
  let finish: () => void = () => {};
  vi.mocked(syncLibrary).mockImplementationOnce(async ({ onProgress }) => {
    onProgress!({ sectionPath: '/library', page: 3, foundCount: 42 });
    await new Promise<void>((resolve) => (finish = resolve));
    return { owned: { bought: [], gift: [], free: [] }, avatars: [] };
  });
  unmount = mountLibrarySyncBar();
  await flush();

  await clickSync();
  expect(syncButton().disabled).toBe(true);
  expect(status().textContent).toBe('同期中… 3 ページ目(42 件)');

  finish();
  await flush();
  expect(syncButton().disabled).toBe(false);
});

it.each([
  [new LibrarySignInRequiredError(), 'ログインしてから同期してください'],
  [new Error('HTTP 500'), '同期に失敗しました。時間をおいて再度お試しください'],
])('keeps everything remembered when a sync fails: %s', async (error, message) => {
  await remember();
  vi.mocked(syncLibrary).mockRejectedValueOnce(error);
  unmount = mountLibrarySyncBar();
  await flush();

  await clickSync();
  expect(status().textContent).toBe(message);
  expect(status().classList.contains('error')).toBe(true);
  expect(syncButton().disabled).toBe(false);
  expect(await ownedItemsItem.getValue()).toEqual(REMEMBERED_OWNED);
  expect(await detectedAvatarsItem.getValue()).toEqual(REMEMBERED_AVATARS);
  expect(await librarySyncedAtItem.getValue()).toBe(SYNCED_AT);
});
