import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { fakeBrowser } from 'wxt/testing/fake-browser';
import { runItemListPage } from '@/src/features/itemListPage';
import { ngRulesItem } from '@/src/storage/items';

const flush = async () => {
  for (let i = 0; i < 5; i++) await new Promise((resolve) => setTimeout(resolve, 0));
};

const SEARCH_PATH = '/ja/search/VRChat';

// A search page as observed on 2026-12-05, trimmed to the layout and one card.
function cardHtml(id: number, title: string): string {
  return `<li class="item-card" data-product-id="${id}" data-product-name="${title}">
    <div class="item-card__wrap"><a class="item-card__thumbnail" href="/items/${id}"></a></div>
    <div class="item-card__title"><a href="/items/${id}">${title}</a></div>
  </li>`;
}

function renderSearchPage(): void {
  document.body.innerHTML = `
    <main>
      <div class="flex justify-center gap-24">
        <div class="w-[176px] hidden screen5:block my-16"></div>
        <div>
          <div class="container">
            <div class="l-row l-market-grid">
              <div class="l-col market-items"><div><ul class="l-cards-5cols">${cardHtml(1, 'Hat')}</ul></div></div>
            </div>
          </div>
        </div>
      </div>
    </main>`;
}

const BOOTH_PLUS_HOSTS = ['booth-plus-menu', 'booth-plus-preview-panel'];
const presentHosts = () => BOOTH_PLUS_HOSTS.filter((tag) => document.querySelector(tag) !== null);
const ngState = (id: number) =>
  document.querySelector<HTMLElement>(`li.item-card[data-product-id="${id}"]`)!.dataset.bpNg;

let invalidate: () => void = () => {};

beforeEach(async () => {
  fakeBrowser.reset();
  history.replaceState(null, '', SEARCH_PATH);
  // Every request this page could make is answered with an error, so nothing leaves the test.
  vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));
  renderSearchPage();
  await runItemListPage({ onInvalidated: (callback) => (invalidate = callback) });
  await flush();
});

afterEach(() => {
  invalidate();
  invalidate = () => {};
  vi.unstubAllGlobals();
  document.body.innerHTML = '';
});

it('runs the menu, the preview panel and the card features on a list page', async () => {
  expect(presentHosts()).toEqual(BOOTH_PLUS_HOSTS);
  expect(document.querySelector('.item-card .bp-card-menu-button')).not.toBeNull();
  expect(document.querySelector('.item-card button[aria-label="プレビュー"]')).not.toBeNull();

  await ngRulesItem.setValue({ shopSubdomains: [], keywords: ['Hat'], tags: [] });
  await flush();
  expect(ngState(1)).toBe('hide');
});

it('removes what it added and stops reacting once the extension is invalidated', async () => {
  invalidate();
  expect(presentHosts()).toEqual([]);

  // Neither rule changes nor cards added later reach the stopped features.
  await ngRulesItem.setValue({ shopSubdomains: [], keywords: ['Hat', 'Cap'], tags: [] });
  document.querySelector('ul.l-cards-5cols')!.insertAdjacentHTML('beforeend', cardHtml(2, 'Cap'));
  await flush();
  expect(ngState(1)).toBeUndefined();
  expect(ngState(2)).toBeUndefined();
  expect(document.querySelector('li[data-product-id="2"] button')).toBeNull();
});
