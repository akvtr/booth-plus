import { afterEach, beforeEach, expect, it } from 'vitest';
import { fakeBrowser } from 'wxt/testing/fake-browser';
import { parseCard } from '@/src/booth/card';
import { createItemBadges } from '@/src/features/itemBadges';
import { recordSeenItem } from '@/src/features/seenItems';
import { ownedItemsItem, seenItemIdsItem, settingsItem } from '@/src/storage/items';

function createCard(id: number) {
  const li = document.createElement('li');
  li.className = 'item-card';
  li.dataset.productId = String(id);
  li.innerHTML = '<div class="item-card__wrap"><div class="item-card__thumbnail"></div></div>';
  document.body.append(li);
  return parseCard(li)!;
}

const flush = async () => {
  for (let i = 0; i < 3; i++) await new Promise((resolve) => setTimeout(resolve, 0));
};

beforeEach(() => fakeBrowser.reset());
afterEach(() => {
  document.body.innerHTML = '';
});

it('badges owned items and follows owned list changes', async () => {
  await ownedItemsItem.setValue({ bought: [1], gift: [], free: [] });
  const badges = await createItemBadges();
  const owned = createCard(1);
  const other = createCard(2);
  badges.handleCard(owned);
  badges.handleCard(other);
  expect(owned.thumbnail.querySelector('.bp-owned-badge')?.textContent).toBe('購入済み');
  expect(other.thumbnail.querySelector('.bp-owned-badge')).toBeNull();

  await ownedItemsItem.setValue({ bought: [1], gift: [2], free: [] });
  await flush();
  expect(other.thumbnail.querySelector('.bp-owned-badge')?.textContent).toBe('受取済み (ギフト)');

  await settingsItem.setValue({ ...(await settingsItem.getValue()), showOwnedBadge: false });
  await flush();
  expect(owned.thumbnail.querySelector('.bp-owned-badge')).toBeNull();
  badges.dispose();
});

it('dims seen items only when enabled and never owned ones', async () => {
  await ownedItemsItem.setValue({ bought: [], gift: [], free: [1] });
  await seenItemIdsItem.setValue([1, 2]);
  const badges = await createItemBadges();
  const owned = createCard(1);
  const seen = createCard(2);
  badges.handleCard(owned);
  badges.handleCard(seen);
  expect(seen.thumbnail.classList.contains('bp-seen')).toBe(false);

  await settingsItem.setValue({ ...(await settingsItem.getValue()), dimSeenItems: true });
  await flush();
  expect(seen.thumbnail.classList.contains('bp-seen')).toBe(true);
  expect(owned.thumbnail.classList.contains('bp-seen')).toBe(false);
  badges.dispose();
});

it('records item pages as seen, most recent last', async () => {
  await recordSeenItem('https://booth.pm/ja/items/10');
  await recordSeenItem('https://shop.booth.pm/items/20');
  await recordSeenItem('https://booth.pm/ja/items/10');
  await recordSeenItem('https://booth.pm/ja/search/x');
  expect(await seenItemIdsItem.getValue()).toEqual([20, 10]);
});
