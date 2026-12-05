import { beforeEach, expect, it } from 'vitest';
import { fakeBrowser } from 'wxt/testing/fake-browser';
import { ownedItemsItem } from '@/src/storage/items';
import { addOwnedIds, countOwnedItems, indexOwnedItems } from '@/src/storage/ownedItems';

beforeEach(() => fakeBrowser.reset());

it('prefers bought over gift over free for the same item', () => {
  const index = indexOwnedItems({ bought: [1], gift: [1, 2], free: [1, 2, 3] });
  expect([...index]).toEqual([
    [1, 'bought'],
    [2, 'gift'],
    [3, 'free'],
  ]);
  expect(countOwnedItems({ bought: [1], gift: [1, 2], free: [3] })).toBe(3);
});

it('adds ids to one section without duplicates', () => {
  expect(addOwnedIds({ bought: [1], gift: [], free: [] }, 'bought', [1, 2])).toEqual({
    bought: [1, 2],
    gift: [],
    free: [],
  });
});

it('migrates the v1 flat id list to bought items', async () => {
  await fakeBrowser.storage.local.set({ ownedItemIds: [5, 6], ownedItemIds$: { v: 1 } });
  await ownedItemsItem.migrate();
  expect(await ownedItemsItem.getValue()).toEqual({ bought: [5, 6], gift: [], free: [] });
});
