import { beforeEach, expect, it } from 'vitest';
import { fakeBrowser } from 'wxt/testing/fake-browser';
import { ngRulesItem, purchaseRecordsItem, settingsItem } from '@/src/storage/items';
import { updateSettings } from '@/src/storage/settings';

beforeEach(() => fakeBrowser.reset());

it('returns fallbacks when nothing is stored', async () => {
  expect((await settingsItem.getValue()).ngDisplayMode).toBe('hide');
  expect(await ngRulesItem.getValue()).toEqual({ shopSubdomains: [], keywords: [], tags: [] });
});

it('turns the sale glow on for settings saved before it existed', async () => {
  await fakeBrowser.storage.sync.set({
    settings: { ngDisplayMode: 'dim', showOwnedBadge: false, dimSeenItems: true, infiniteScroll: true },
    settings$: { v: 1 },
  });
  await settingsItem.migrate();
  expect(await settingsItem.getValue()).toEqual({
    ngDisplayMode: 'dim',
    showOwnedBadge: false,
    dimSeenItems: true,
    infiniteScroll: true,
    glowSaleItems: true,
    hideLowWishItems: false,
    wishCountThreshold: 0,
    infiniteScrollSuggested: false,
  });
});

it('keeps the wish count filter off for settings saved before it existed', async () => {
  const saved = {
    ngDisplayMode: 'collapse',
    showOwnedBadge: true,
    dimSeenItems: true,
    infiniteScroll: false,
    glowSaleItems: false,
  };
  await fakeBrowser.storage.sync.set({ settings: saved, settings$: { v: 2 } });
  await settingsItem.migrate();
  expect(await settingsItem.getValue()).toEqual({
    ...saved,
    hideLowWishItems: false,
    wishCountThreshold: 0,
    infiniteScrollSuggested: false,
  });
});

it('keeps every change when settings are updated at the same time', async () => {
  await Promise.all([
    updateSettings(() => ({ wishCountThreshold: 10 })),
    updateSettings(() => ({ hideLowWishItems: true })),
  ]);
  expect(await settingsItem.getValue()).toMatchObject({ wishCountThreshold: 10, hideLowWishItems: true });
});

it('keeps purchase records saved before item names were added', async () => {
  const saved = { 1: { amount: 1000, month: '2025-05' } };
  await fakeBrowser.storage.local.set({ purchaseRecords: saved, purchaseRecords$: { v: 1 } });
  await purchaseRecordsItem.migrate();
  expect(await purchaseRecordsItem.getValue()).toEqual(saved);
});
