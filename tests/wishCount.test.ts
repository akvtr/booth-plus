import { afterEach, expect, it, vi } from 'vitest';
import { fetchWishCounts, readWishCount } from '@/src/booth/wishCount';
import { parseWishCountThreshold } from '@/src/ui/extensionMenu/wishCountSection';

afterEach(() => {
  vi.unstubAllGlobals();
});

// A card's wish button as observed on 2026-12-29; its place is empty until BOOTH has loaded the counts.
function cardWithButton(text: string | null): HTMLElement {
  const card = document.createElement('li');
  card.className = 'item-card';
  const button = text === null ? '' : `<button><pixiv-icon></pixiv-icon><div class="typography-14">${text}</div></button>`;
  card.innerHTML = `<div class="price">¥ 500</div>
    <div class="l-item-card-favorite"><div class="js-item-card-wish-list-button"><form></form>${button}</div></div>`;
  return card;
}

it.each([
  ['5', 5],
  ['46746', 46746],
  ['1,234', 1234],
  ['スキ！', 0],
  ['Love it !', 0],
  [null, null],
  ['', null],
  ['1.2k', null],
  ['NaN', null],
  ['12,34', null],
])('reads the wish button %j as %j', (text, expected) => {
  expect(readWishCount(cardWithButton(text))).toBe(expected);
});

it('requests the counts of all items at once and drops unusable ones', async () => {
  const fetchMock = vi.fn(async (_url: string) =>
    Response.json({ item_ids: [], wishlists_counts: { 1: 0, 2: 1234, 3: null, 4: -1 } }),
  );
  vi.stubGlobal('fetch', fetchMock);
  expect([...(await fetchWishCounts([1, 2, 3, 4]))]).toEqual([
    [1, 0],
    [2, 1234],
  ]);
  const url = new URL(fetchMock.mock.calls[0]![0]);
  expect(url.origin + url.pathname).toBe('https://accounts.booth.pm/wish_lists.json');
  expect(url.searchParams.getAll('item_ids[]')).toEqual(['1', '2', '3', '4']);
});

it.each([
  ['0', 0],
  ['１０', 10],
  [' 7 ', 7],
  ['', null],
  ['-1', null],
  ['1.5', null],
  ['1e3', null],
  ['9007199254740992', null],
])('reads the threshold %j as %j', (text, expected) => {
  expect(parseWishCountThreshold(text)).toBe(expected);
});
