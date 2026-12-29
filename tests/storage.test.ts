import { beforeEach, expect, it } from 'vitest';
import { fakeBrowser } from 'wxt/testing/fake-browser';
import { ngRulesItem, purchaseRecordsItem, settingsItem } from '@/src/storage/items';
import { updateSettings } from '@/src/storage/settings';

beforeEach(() => fakeBrowser.reset());

it('returns fallbacks when nothing is stored', async () => {
  expect((await settingsItem.getValue()).ngDisplayMode).toBe('hide');
  expect(await ngRulesItem.getValue()).toEqual({ shopSubdomains: [], keywords: [], tags: [] });
});

it('turns the sale labels on for settings saved before it existed', async () => {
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
    showSaleLabels: true,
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
  };
  await fakeBrowser.storage.sync.set({ settings: { ...saved, glowSaleItems: false }, settings$: { v: 2 } });
  await settingsItem.migrate();
  expect(await settingsItem.getValue()).toEqual({
    ...saved,
    showSaleLabels: false,
    hideLowWishItems: false,
    wishCountThreshold: 0,
    infiniteScrollSuggested: false,
  });
});

it.each([true, false])('carries the sale glow choice (%s) over to the sale labels', async (glowSaleItems) => {
  const { showSaleLabels: _replaced, ...unchanged } = await settingsItem.getValue();
  await fakeBrowser.storage.sync.set({ settings: { ...unchanged, glowSaleItems }, settings$: { v: 3 } });
  await settingsItem.migrate();
  expect(await settingsItem.getValue()).toEqual({ ...unchanged, showSaleLabels: glowSaleItems });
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
