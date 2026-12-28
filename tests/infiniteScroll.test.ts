import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { fakeBrowser } from 'wxt/testing/fake-browser';
import { mountInfiniteScroll } from '@/src/features/infiniteScroll';
import { settingsItem } from '@/src/storage/items';

const SEARCH_PATH = '/ja/search/VRChat';
// Far enough below the window that nothing loads yet.
const FAR_BELOW = 100_000;
const PAGER_HEIGHT = 28;

// A search page as observed on 2026-12-06, trimmed to the layout, the card list and the pager.
function searchPageHtml(page: number, itemIds: number[], hasNextPage: boolean): string {
  const cards = itemIds
    .map((id) => `<li class="item-card" data-product-id="${id}"><div class="item-card__title">Item ${id}</div></li>`)
    .join('');
  const nextLink = hasNextPage ? `<li><a rel="next" class="nav-item" href="${SEARCH_PATH}?page=${page + 1}"></a></li>` : '';
  return `<main><div class="flex">
    <div class="sidebar"></div>
    <div><div class="container"><div class="l-row l-market-grid"><div class="l-col market-items">
      <div class="u-mt-400"><ul class="l-cards-5cols">${cards}</ul></div>
      <div class="pager"><nav><ul><li class="current"><a class="nav-item">${page}</a></li>${nextLink}</ul></nav></div>
    </div></div></div></div>
  </div></main>`;
}

function parse(html: string): Document {
  return new DOMParser().parseFromString(html, 'text/html');
}

const flush = async () => {
  for (let i = 0; i < 5; i++) await new Promise((resolve) => setTimeout(resolve, 0));
};

// happy-dom has no layout, so the pager's position in the window is set by hand.
let pagerTop = FAR_BELOW;
const scrollPagerTo = (top: number) => {
  pagerTop = top;
  dispatchEvent(new Event('scroll'));
};

const cardIds = () => [...document.querySelectorAll<HTMLElement>('li.item-card')].map((card) => card.dataset.productId);
const separators = () => [...document.querySelectorAll('.bp-page-separator')].map((separator) => separator.textContent);
const status = () => document.querySelector('.bp-next-page-status')?.textContent;

const noFilter = { prepareAddedPage: async () => {}, hidesWholePage: () => false, onFiltered: () => () => {} };

let unmount: () => void = () => {};

beforeEach(() => {
  fakeBrowser.reset();
  history.replaceState(null, '', SEARCH_PATH);
  document.body.innerHTML = searchPageHtml(1, [1, 2], true);
  pagerTop = FAR_BELOW;
  const pager = document.querySelector('.pager')!;
  vi.spyOn(pager, 'getBoundingClientRect').mockImplementation(
    () => ({ top: pagerTop, bottom: pagerTop + PAGER_HEIGHT }) as DOMRect,
  );
});

afterEach(() => {
  unmount();
  vi.restoreAllMocks();
  document.body.innerHTML = '';
});

it('adds the next page of cards below a separator when the pager comes near', async () => {
  const fetchDocument = vi.fn(async () => parse(searchPageHtml(2, [3, 4], true)));
  unmount = await mountInfiniteScroll({ fetchDocument, filter: noFilter });
  expect(fetchDocument).not.toHaveBeenCalled();

  scrollPagerTo(innerHeight + 1000);
  // The added cards push the pager away again.
  pagerTop = FAR_BELOW;
  await flush();

  expect(fetchDocument).toHaveBeenCalledWith(`${location.origin}${SEARCH_PATH}?page=2`);
  expect(cardIds()).toEqual(['1', '2', '3', '4']);
  expect(separators()).toEqual(['— 2 ページ目 —']);
  expect(location.search).toBe('?page=2');
});

it('keeps the pager at the end, leading on from the last loaded page', async () => {
  const fetchDocument = vi.fn(async (url: string) => {
    const page = Number(new URL(url).searchParams.get('page'));
    return parse(searchPageHtml(page, [page * 10], page < 3));
  });
  unmount = await mountInfiniteScroll({ fetchDocument, filter: noFilter });

  scrollPagerTo(0);
  pagerTop = FAR_BELOW;
  await flush();
  expect(document.querySelector<HTMLAnchorElement>('.pager a[rel="next"]')?.getAttribute('href')).toBe(
    `${SEARCH_PATH}?page=3`,
  );
  expect(document.querySelector('.pager')?.previousElementSibling?.className).toBe('bp-next-page-status');

  scrollPagerTo(0);
  pagerTop = FAR_BELOW;
  await flush();
  expect(cardIds()).toEqual(['1', '2', '20', '30']);
  expect(separators()).toEqual(['— 2 ページ目 —', '— 3 ページ目 —']);

  // The last page has no next link, so nothing more is requested.
  scrollPagerTo(0);
  await flush();
  expect(fetchDocument).toHaveBeenCalledTimes(2);
});

it('loads the next page after a jump past the pager, and shows its cards', async () => {
  // Bringing the new page to the top leaves its cards, and the pager after them, below the window.
  const scrollIntoView = vi.spyOn(HTMLElement.prototype, 'scrollIntoView').mockImplementation(() => {
    pagerTop = FAR_BELOW;
  });
  const fetchDocument = vi.fn(async () => parse(searchPageHtml(2, [3], true)));
  unmount = await mountInfiniteScroll({ fetchDocument, filter: noFilter });

  // As with the End key: the pager goes from far below the window to above it in one scroll.
  scrollPagerTo(-1000);
  await flush();

  expect(cardIds()).toEqual(['1', '2', '3']);
  expect(scrollIntoView).toHaveBeenCalledTimes(1);
  expect(scrollIntoView.mock.contexts[0]).toBe(document.querySelector('.bp-page-separator'));
});

it('leaves the scroll position alone while the user is still above the pager', async () => {
  const scrollIntoView = vi.spyOn(HTMLElement.prototype, 'scrollIntoView').mockImplementation(() => {});
  const fetchDocument = vi.fn(async () => parse(searchPageHtml(2, [3], true)));
  unmount = await mountInfiniteScroll({ fetchDocument, filter: noFilter });

  scrollPagerTo(innerHeight);
  pagerTop = FAR_BELOW;
  await flush();

  expect(cardIds()).toEqual(['1', '2', '3']);
  expect(scrollIntoView).not.toHaveBeenCalled();
});

it('requests one page at a time while scrolling', async () => {
  let resolvePage: (page: Document) => void = () => {};
  const fetchDocument = vi.fn(() => new Promise<Document>((resolve) => (resolvePage = resolve)));
  unmount = await mountInfiniteScroll({ fetchDocument, filter: noFilter });

  scrollPagerTo(0);
  scrollPagerTo(0);
  expect(status()).toBe('次のページを読み込み中…');
  pagerTop = FAR_BELOW;
  resolvePage(parse(searchPageHtml(2, [3], true)));
  await flush();

  expect(fetchDocument).toHaveBeenCalledTimes(1);
  expect(status()).toBe('');
});

it('stops and points to the pager when a page fails to load', async () => {
  const fetchDocument = vi.fn(async () => {
    throw new Error('HTTP 500');
  });
  unmount = await mountInfiniteScroll({ fetchDocument, filter: noFilter });

  scrollPagerTo(0);
  await flush();
  scrollPagerTo(0);
  await flush();

  expect(fetchDocument).toHaveBeenCalledTimes(1);
  expect(status()).toBe('次のページを読み込めませんでした。下のページ送りから開けます');
  expect(cardIds()).toEqual(['1', '2']);
});

it('loads nothing while turned off, and starts as soon as it is turned on', async () => {
  await settingsItem.setValue({ ...(await settingsItem.getValue()), infiniteScroll: false });
  const fetchDocument = vi.fn(async () => {
    // The added cards push the pager away again.
    pagerTop = FAR_BELOW;
    return parse(searchPageHtml(2, [3], true));
  });
  unmount = await mountInfiniteScroll({ fetchDocument, filter: noFilter });

  scrollPagerTo(0);
  await flush();
  expect(fetchDocument).not.toHaveBeenCalled();

  await settingsItem.setValue({ ...(await settingsItem.getValue()), infiniteScroll: true });
  await flush();
  expect(fetchDocument).toHaveBeenCalledTimes(1);
});

it('stops loading once turned off', async () => {
  const fetchDocument = vi.fn(async () => parse(searchPageHtml(2, [3], true)));
  unmount = await mountInfiniteScroll({ fetchDocument, filter: noFilter });

  await settingsItem.setValue({ ...(await settingsItem.getValue()), infiniteScroll: false });
  await flush();
  scrollPagerTo(0);
  await flush();
  expect(fetchDocument).not.toHaveBeenCalled();
});

it('does nothing on pages without search results', async () => {
  document.body.innerHTML = '<ul class="l-cards-5cols"><li class="item-card" data-product-id="1"></li></ul>';
  const fetchDocument = vi.fn();
  unmount = await mountInfiniteScroll({ fetchDocument, filter: noFilter });

  dispatchEvent(new Event('scroll'));
  await flush();
  expect(fetchDocument).not.toHaveBeenCalled();
});

it('pauses after a page with nothing left to show, and goes on one page per click', async () => {
  const fetchDocument = vi.fn(async (url: string) => {
    const page = Number(new URL(url).searchParams.get('page'));
    return parse(searchPageHtml(page, [page * 10], page < 4));
  });
  let refilter: () => void = () => {};
  const shownPages = new Set<string>();
  const filter = {
    prepareAddedPage: async () => {},
    hidesWholePage: (list: HTMLElement) => !shownPages.has(list.querySelector<HTMLElement>('li')!.dataset.productId!),
    onFiltered: (listener: () => void) => {
      refilter = listener;
      return () => {};
    },
  };
  unmount = await mountInfiniteScroll({ fetchDocument, filter });
  const loadNext = () => document.querySelector<HTMLButtonElement>('.bp-load-next-page');

  scrollPagerTo(0);
  await flush();
  expect(fetchDocument).toHaveBeenCalledTimes(1);
  expect(loadNext()?.textContent).toBe('次のページを読み込む');
  // Neither scrolling nor filtering again with the same result goes on.
  scrollPagerTo(0);
  refilter();
  await flush();
  expect(fetchDocument).toHaveBeenCalledTimes(1);

  loadNext()!.click();
  await flush();
  expect(fetchDocument).toHaveBeenCalledTimes(2);
  expect(loadNext()).not.toBeNull();

  // Once the page's cards are shown again there is no reason to wait. Page 4 is the last: no button.
  shownPages.add('30');
  refilter();
  await flush();
  expect(fetchDocument).toHaveBeenCalledTimes(3);
  expect(loadNext()).toBeNull();
});

it('offers no button when turned off while the page was loading', async () => {
  let finishPreparing: () => void = () => {};
  const filter = {
    ...noFilter,
    prepareAddedPage: () => new Promise<void>((resolve) => (finishPreparing = resolve)),
    hidesWholePage: () => true,
  };
  const fetchDocument = vi.fn(async () => parse(searchPageHtml(2, [3], true)));
  unmount = await mountInfiniteScroll({ fetchDocument, filter });
  scrollPagerTo(0);
  await flush();
  await settingsItem.setValue({ ...(await settingsItem.getValue()), infiniteScroll: false });
  await flush();
  finishPreparing();
  await flush();

  expect(cardIds()).toEqual(['1', '2', '3']);
  expect(document.querySelector('.bp-load-next-page')).toBeNull();
});

it('pauses when an already added page is emptied later, but not for the page the user opened', async () => {
  let refilter: () => void = () => {};
  let hidden = true;
  const filter = {
    ...noFilter,
    hidesWholePage: () => hidden,
    onFiltered: (listener: () => void) => {
      refilter = listener;
      return () => {};
    },
  };
  const fetchDocument = vi.fn(async () => {
    hidden = false;
    pagerTop = FAR_BELOW;
    return parse(searchPageHtml(2, [3], true));
  });
  unmount = await mountInfiniteScroll({ fetchDocument, filter });

  pagerTop = 0;
  refilter();
  await flush();
  expect(fetchDocument).toHaveBeenCalledTimes(1);

  hidden = true;
  pagerTop = 0;
  refilter();
  await flush();
  expect(fetchDocument).toHaveBeenCalledTimes(1);
  expect(document.querySelector('.bp-load-next-page')).not.toBeNull();
});
