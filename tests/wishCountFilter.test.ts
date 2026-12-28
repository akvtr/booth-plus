import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { fakeBrowser } from 'wxt/testing/fake-browser';
import { observeCards } from '@/src/booth/card';
import { createNgFilter, type NgFilter } from '@/src/features/ngFilter';
import { ngRulesItem } from '@/src/storage/items';
import { updateSettings } from '@/src/storage/settings';

const flush = async () => {
  for (let i = 0; i < 5; i++) await new Promise((resolve) => setTimeout(resolve, 0));
};

const buttonHtml = (text: string | null) => (text === null ? '' : `<button><div>${text}</div></button>`);
const cardHtml = (id: number, count: string | null) => `<li class="item-card" data-product-id="${id}" data-product-brand="shop${id}">
  <div class="item-card__wrap"><div class="l-item-card-favorite"><div class="place">${buttonHtml(count)}</div></div></div></li>`;
const listHtml = (cards: string) => `<ul class="l-cards-5cols">${cards}</ul>`;

function renderSearchPage(counts: (string | null)[]): void {
  document.body.innerHTML = `<main><div class="flex"><div></div><div><div class="container"><div class="l-market-grid">
    <div>${listHtml(counts.map((count, index) => cardHtml(index + 1, count)).join(''))}</div>
  </div></div></div></div></main>
  <section>${listHtml(cardHtml(90, '0'))}</section>`;
}

const hiddenIds = () =>
  [...document.querySelectorAll<HTMLElement>('li.item-card')]
    .filter((card) => card.dataset.bpNg === 'hide')
    .map((card) => Number(card.dataset.productId));
const cardElement = (id: number) => document.querySelector<HTMLElement>(`li[data-product-id="${id}"]`)!;
const emptyNotice = () => document.querySelector('.bp-empty-results')?.textContent;

let filter: NgFilter;
let stopObserving: () => void = () => {};
const fetchMock = vi.fn();

async function start(): Promise<void> {
  filter = await createNgFilter();
  stopObserving = observeCards(document.body, filter.handleCard);
  await flush();
}

function addedPage(cards: string): HTMLElement {
  const template = document.createElement('div');
  template.innerHTML = listHtml(cards);
  return template.firstElementChild as HTMLElement;
}

beforeEach(() => {
  fakeBrowser.reset();
  fetchMock.mockReset();
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
  stopObserving();
  filter.dispose();
  vi.unstubAllGlobals();
  document.body.innerHTML = '';
});

it('hides cards at or below the number, only in the main results and never at an unknown count', async () => {
  renderSearchPage(['スキ！', '10', '11', '1,234', null]);
  await start();
  expect(hiddenIds()).toEqual([]);

  await updateSettings(() => ({ hideLowWishItems: true, wishCountThreshold: 10 }));
  await flush();
  expect(hiddenIds()).toEqual([1, 2]);
  await updateSettings(() => ({ wishCountThreshold: 0 }));
  await flush();
  expect(hiddenIds()).toEqual([1]);
  await updateSettings(() => ({ wishCountThreshold: 1234 }));
  await flush();
  expect(hiddenIds()).toEqual([1, 2, 3, 4]);
  await updateSettings(() => ({ hideLowWishItems: false }));
  await flush();
  expect(hiddenIds()).toEqual([]);
  // The counts of the page itself are BOOTH's own to load.
  expect(fetchMock).not.toHaveBeenCalled();
});

it('filters a card once BOOTH renders its count', async () => {
  await updateSettings(() => ({ hideLowWishItems: true, wishCountThreshold: 3 }));
  renderSearchPage([null, '50']);
  await start();
  expect(hiddenIds()).toEqual([]);

  cardElement(1).querySelector('.place')!.innerHTML = buttonHtml('2');
  await flush();
  expect(hiddenIds()).toEqual([1]);
});

it('goes back to the shop rule\'s look when turned off, counting the card once', async () => {
  await ngRulesItem.setValue({ shopSubdomains: ['shop1'], keywords: [], tags: [] });
  await updateSettings(() => ({ ngDisplayMode: 'collapse' }));
  renderSearchPage(['0', '5']);
  await start();
  expect(cardElement(1).dataset.bpNg).toBe('collapse');

  // 0 is written as a label by BOOTH; a plain 0 is read as well.
  await updateSettings(() => ({ hideLowWishItems: true }));
  await flush();
  expect(cardElement(1).dataset.bpNg).toBe('hide');
  expect(cardElement(1).querySelector('.bp-ng-overlay')).toBeNull();
  expect(filter.countExcluded()).toBe(1);

  await updateSettings(() => ({ hideLowWishItems: false }));
  await flush();
  expect(cardElement(1).dataset.bpNg).toBe('collapse');
  expect(filter.countExcluded()).toBe(1);
});

it('says so when every result is hidden, until one is shown again', async () => {
  await updateSettings(() => ({ hideLowWishItems: true, wishCountThreshold: 5 }));
  renderSearchPage(['1', '2']);
  await start();
  expect(emptyNotice()).toBe('絞り込みにより表示できる商品がありません。B+ の『除外』で条件を変更できます。');

  await updateSettings(() => ({ wishCountThreshold: 1 }));
  await flush();
  expect(emptyNotice()).toBeUndefined();
});

it('requests the counts of an added page once, before it is shown', async () => {
  fetchMock.mockImplementation(async () => Response.json({ wishlists_counts: { 21: 1, 22: 9 } }));
  await updateSettings(() => ({ hideLowWishItems: true, wishCountThreshold: 5 }));
  renderSearchPage(['50']);
  await start();

  const page = addedPage(cardHtml(21, null) + cardHtml(22, null));
  await filter.prepareAddedPage(page);
  document.querySelector('main ul')!.after(page);
  expect(filter.hidesWholePage(page)).toBe(false);
  await flush();
  expect(hiddenIds()).toEqual([21]);

  await updateSettings(() => ({ wishCountThreshold: 9 }));
  await flush();
  expect(filter.hidesWholePage(page)).toBe(true);
  expect(fetchMock).toHaveBeenCalledTimes(1);
});

it('requests nothing for added pages while off, and catches up when turned on', async () => {
  fetchMock.mockImplementation(async () => Response.json({ wishlists_counts: { 21: 0 } }));
  renderSearchPage(['50']);
  await start();
  const page = addedPage(cardHtml(21, null));
  await filter.prepareAddedPage(page);
  document.querySelector('main ul')!.after(page);
  await flush();
  expect(fetchMock).not.toHaveBeenCalled();

  await updateSettings(() => ({ hideLowWishItems: true }));
  await flush();
  expect(fetchMock).toHaveBeenCalledTimes(1);
  expect(hiddenIds()).toEqual([21]);
});

it('shows an added page whose counts could not be loaded', async () => {
  fetchMock.mockRejectedValue(new Error('offline'));
  await updateSettings(() => ({ hideLowWishItems: true, wishCountThreshold: 100 }));
  renderSearchPage(['500']);
  await start();
  const page = addedPage(cardHtml(21, null));
  await filter.prepareAddedPage(page);
  document.querySelector('main ul')!.after(page);
  await flush();
  expect(hiddenIds()).toEqual([]);
  expect(filter.hidesWholePage(page)).toBe(false);
});
