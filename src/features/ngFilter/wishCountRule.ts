import { parseCard, type ItemCard } from '@/src/booth/card';
import { LEGACY_CARD, MARKET_LIST_PAGE } from '@/src/booth/selectors';
import { fetchWishCounts, readWishCount } from '@/src/booth/wishCount';
import type { Settings } from '@/src/storage/items';
import { wait } from '@/src/wait';

const MAIN_CARD_LIST = `${MARKET_LIST_PAGE.layout} ${MARKET_LIST_PAGE.cardList}`;
// Between the requests for pages that were already open when the rule was turned on.
const REQUEST_INTERVAL = 500;

export function findMainCardLists(): HTMLElement[] {
  return [...document.querySelectorAll<HTMLElement>(MAIN_CARD_LIST)];
}

export interface WishCountRule {
  isOn(): boolean;
  hides(card: ItemCard): boolean;
  setSettings(settings: Settings): void;
  /** Calls back when BOOTH renders or changes the card's count. */
  watchCard(card: ItemCard): void;
  /** Gets the counts of a page that infinite scroll is about to add. Never rejects. */
  prepareAddedPage(cardList: HTMLElement): Promise<void>;
  dispose(): void;
}

/**
 * Decides which cards of the main results have too few wishes. BOOTH renders counts only on the cards the
 * page came with, so those of pages added by infinite scroll are requested, once a page and only while the
 * rule is on. A card whose count is unknown is never hidden.
 */
export function createWishCountRule(
  initialSettings: Settings,
  onCountsChanged: (cardElements: Iterable<HTMLElement>) => void,
): WishCountRule {
  let settings = initialSettings;
  let disposed = false;
  const fetchedCounts = new Map<number, number>();
  // Pages added by infinite scroll -> the request for their counts, or null while there is none.
  const addedPages = new Map<HTMLElement, Promise<void> | null>();

  const cardElementsOf = (cardList: HTMLElement) => [...cardList.querySelectorAll<HTMLElement>(LEGACY_CARD.root)];

  function loadCounts(cardList: HTMLElement): Promise<void> {
    const itemIds = cardElementsOf(cardList).flatMap((cardElement) => parseCard(cardElement)?.id ?? []);
    if (itemIds.length === 0) return Promise.resolve();
    const request = fetchWishCounts(itemIds).then(
      (counts) => counts.forEach((count, id) => fetchedCounts.set(id, count)),
      // The cards stay visible; turning the rule on again retries.
      () => void addedPages.set(cardList, null),
    );
    addedPages.set(cardList, request);
    return request;
  }

  async function loadMissingCounts(): Promise<void> {
    const missing = [...addedPages].filter(([, request]) => request === null).map(([cardList]) => cardList);
    for (const [index, cardList] of missing.entries()) {
      if (index > 0) await wait(REQUEST_INTERVAL);
      if (disposed || !settings.hideLowWishItems) return;
      // Turned off and on again meanwhile, another run may have got to this page first.
      if (addedPages.get(cardList) !== null) continue;
      await loadCounts(cardList);
      onCountsChanged(cardElementsOf(cardList));
    }
  }

  const buttonObserver = new MutationObserver((mutations) => {
    const changed = new Set<HTMLElement>();
    for (const { target } of mutations) {
      const cardElement = (target instanceof Element ? target : target.parentElement)?.closest<HTMLElement>(LEGACY_CARD.root);
      if (cardElement) changed.add(cardElement);
    }
    onCountsChanged(changed);
  });

  return {
    isOn: () => settings.hideLowWishItems,
    hides(card) {
      if (!settings.hideLowWishItems || !card.element.closest(MAIN_CARD_LIST)) return false;
      const count = readWishCount(card.element) ?? fetchedCounts.get(card.id);
      return count !== undefined && count <= settings.wishCountThreshold;
    },
    setSettings(next) {
      const turnedOn = next.hideLowWishItems && !settings.hideLowWishItems;
      settings = next;
      if (turnedOn) void loadMissingCounts();
    },
    watchCard(card) {
      const place = card.element.querySelector(LEGACY_CARD.wishButtonPlace);
      if (place) buttonObserver.observe(place, { childList: true, characterData: true, subtree: true });
    },
    prepareAddedPage(cardList) {
      addedPages.set(cardList, null);
      return settings.hideLowWishItems ? loadCounts(cardList) : Promise.resolve();
    },
    dispose() {
      disposed = true;
      buttonObserver.disconnect();
    },
  };
}
