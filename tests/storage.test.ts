import { beforeEach, expect, it } from 'vitest';
import { fakeBrowser } from 'wxt/testing/fake-browser';
import { ngRulesItem, settingsItem } from '@/src/storage/items';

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
  });
});
