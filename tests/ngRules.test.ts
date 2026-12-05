import { beforeEach, expect, it } from 'vitest';
import { fakeBrowser } from 'wxt/testing/fake-browser';
import { ngRulesItem, shopDisplayNamesItem } from '@/src/storage/items';
import { addExcludedKeyword, addExcludedShop, removeExcludedShop } from '@/src/storage/ngRules';

beforeEach(() => fakeBrowser.reset());

it('records shop display names and ignores duplicates', async () => {
  await addExcludedShop('shop', 'Shop Name');
  await addExcludedShop('shop', 'Shop Name');
  expect((await ngRulesItem.getValue()).shopSubdomains).toEqual(['shop']);
  expect(await shopDisplayNamesItem.getValue()).toEqual({ shop: 'Shop Name' });
});

it('removes shops case-insensitively', async () => {
  await addExcludedShop('Shop', 'x');
  await removeExcludedShop('shop');
  expect((await ngRulesItem.getValue()).shopSubdomains).toEqual([]);
});

it('adds keywords once', async () => {
  await addExcludedKeyword('AI');
  await addExcludedKeyword('AI');
  expect((await ngRulesItem.getValue()).keywords).toEqual(['AI']);
});
