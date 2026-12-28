import { MARKET_LIST_PAGE } from '@/src/booth/selectors';
import type { NgFilter } from '@/src/features/ngFilter';
import { settingsItem } from '@/src/storage/items';
import { element } from '@/src/ui/dom';
import { MESSAGES } from '@/src/ui/messages';
import './infiniteScroll.css';

// Starts loading once the pager is this close below the window, so the next cards are usually in place
// by the time the user reaches the end.
const PREFETCH_DISTANCE = 1500;
const PAGE_PARAMETER = 'page';
// BOOTH's first page carries no page parameter.
const FIRST_PAGE = 1;
const SEPARATOR_CLASS = 'bp-page-separator';
const STATUS_CLASS = 'bp-next-page-status';
const LOAD_NEXT_CLASS = 'bp-load-next-page';

export interface InfiniteScrollDependencies {
  fetchDocument(url: string): Promise<Document>;
  filter: Pick<NgFilter, 'prepareAddedPage' | 'hidesWholePage' | 'onFiltered'>;
}

function findCardList(root: ParentNode): HTMLElement | null {
  return root.querySelector<HTMLElement>(`${MARKET_LIST_PAGE.layout} ${MARKET_LIST_PAGE.cardList}`);
}

function findPager(root: ParentNode): HTMLElement | null {
  return root.querySelector<HTMLElement>(`${MARKET_LIST_PAGE.layout} ${MARKET_LIST_PAGE.pager}`);
}

function pageNumber(url: string): number {
  return Number(new URL(url).searchParams.get(PAGE_PARAMETER) ?? FIRST_PAGE);
}

/**
 * Loads the next page of search results when the pager comes near, and adds its cards below the current ones
 * with a separator naming the page. The pager stays at the end, showing the last loaded page, as a fallback.
 * The card observer picks up the added cards, so every card feature applies to them too.
 * Follows the infiniteScroll setting while the page is open.
 * While items with few wishes are hidden, it pauses after a page with nothing left to show and offers a button,
 * since page after page would otherwise be requested without the user scrolling.
 * Returns a function that stops loading.
 */
export async function mountInfiniteScroll(dependencies: InfiniteScrollDependencies): Promise<() => void> {
  const cardList = findCardList(document);
  const pager = findPager(document);
  if (!cardList || !pager) return () => {};
  let lastCardList = cardList;

  const status = element('div', { className: STATUS_CLASS });
  status.setAttribute('role', 'status');
  pager.before(status);
  let loading = false;
  let stopped = false;
  let paused = false;
  let enabled = (await settingsItem.getValue()).infiniteScroll;

  // Also true once the pager has scrolled past the top, so jumping to the end of the page loads the next one too.
  const loadIfNear = (): void => {
    if (!enabled || loading || stopped || paused) return;
    if (pager.getBoundingClientRect().top < innerHeight + PREFETCH_DISTANCE) void loadNextPage();
  };

  const findNextUrl = () => pager.querySelector<HTMLAnchorElement>(MARKET_LIST_PAGE.nextPageLink)?.href;

  const pause = (): void => {
    if (paused) return;
    paused = true;
    const button = element('button', {
      type: 'button',
      className: LOAD_NEXT_CLASS,
      textContent: MESSAGES.loadNextPage,
    });
    button.addEventListener('click', () => {
      resume();
      void loadNextPage();
    });
    status.replaceChildren(button);
  };

  const resume = (): void => {
    if (!paused) return;
    paused = false;
    status.replaceChildren();
  };

  // Pauses when the last added page has nothing to show, and otherwise loads the next one once it is near.
  // The page the user opened themselves never pauses, so the first page after it is always tried.
  const pauseOrLoad = (): void => {
    if (loading || stopped) return;
    const lastPageAdded = lastCardList !== cardList;
    if (enabled && lastPageAdded && findNextUrl() && dependencies.filter.hidesWholePage(lastCardList)) {
      pause();
      return;
    }
    resume();
    loadIfNear();
  };

  const stop = () => {
    stopped = true;
    removeEventListener('scroll', loadIfNear);
  };

  const loadNextPage = async (): Promise<void> => {
    const nextUrl = findNextUrl();
    if (!nextUrl) {
      stop();
      return;
    }
    loading = true;
    status.textContent = MESSAGES.nextPageLoading;
    try {
      const nextPage = await dependencies.fetchDocument(nextUrl);
      if (stopped) return;
      const nextCardList = findCardList(nextPage);
      if (!nextCardList) throw new Error(`No card list on ${nextUrl}`);
      await dependencies.filter.prepareAddedPage(nextCardList);
      if (stopped) return;
      // BOOTH has recommendations and the footer below the pager, taller than the window. Someone who scrolled
      // into them while the page loaded would not see the cards added above, so they are taken to the new page.
      const passedPager = pager.getBoundingClientRect().bottom < 0;
      const separator = element('div', { className: SEPARATOR_CLASS, textContent: MESSAGES.pageSeparator(pageNumber(nextUrl)) });
      lastCardList.after(separator, nextCardList);
      lastCardList = nextCardList;
      // Without a pager on the next page there is no further page, and the emptied pager stops the loading.
      pager.replaceChildren(...(findPager(nextPage)?.childNodes ?? []));
      // A reload then opens the page being read rather than the first one.
      history.replaceState(history.state, '', nextUrl);
      status.textContent = '';
      loading = false;
      if (passedPager) separator.scrollIntoView({ block: 'start' });
      // A page with few cards left leaves the pager near, so the next one loads without a scroll.
      pauseOrLoad();
    } catch {
      if (stopped) return;
      // Stop rather than retry on every scroll; the pager still leads to the next page.
      status.textContent = MESSAGES.nextPageFailed;
      stop();
    }
  };

  // Turned on from the menu, it starts right away, without reloading the page.
  const unwatchSettings = settingsItem.watch((settings) => {
    enabled = settings.infiniteScroll;
    pauseOrLoad();
  });
  // Hiding cards brings the pager nearer without a scroll, and can empty or refill the last page.
  const stopListening = dependencies.filter.onFiltered(pauseOrLoad);
  addEventListener('scroll', loadIfNear, { passive: true });
  loadIfNear();
  return () => {
    unwatchSettings();
    stopListening();
    stop();
    status.remove();
  };
}
