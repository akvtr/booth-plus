import { beforeEach, expect, it } from 'vitest';
import { fakeBrowser } from 'wxt/testing/fake-browser';
import { ngRulesItem, settingsItem } from '@/src/storage/items';

beforeEach(() => fakeBrowser.reset());

it('returns fallbacks when nothing is stored', async () => {
  expect((await settingsItem.getValue()).ngDisplayMode).toBe('collapse');
  expect(await ngRulesItem.getValue()).toEqual({ shopSubdomains: [], keywords: [], tags: [] });
});
