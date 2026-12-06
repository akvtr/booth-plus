import { parseCard } from './card';
import { LEGACY_CARD, MARKET_LIST_PAGE } from './selectors';

// Parts of BOOTH's markup that the extension relies on and can check on a page that should have them.
export type BrokenPart = 'listLayout' | 'itemCards';

const MARKET_HOST = 'booth.pm';
// /{lang}/search/{keyword}, /{lang}/browse/{category} and /{lang}/items, but not /{lang}/items/{id}.
const MARKET_LIST_PATH_PATTERN = /^(?:\/[a-z-]+)?\/(?:(?:search|browse)(?:\/|$)|items\/?$)/;

function isMarketListPage(location: { hostname: string; pathname: string }): boolean {
  return location.hostname === MARKET_HOST && MARKET_LIST_PATH_PATTERN.test(location.pathname);
}

/**
 * Parts of BOOTH's markup that no longer match the selectors on a page known to contain them.
 * The features that use a missing part already do nothing on their own; this only finds them so the
 * user can be told why. Search results with no hits keep the layout and only lack the card list
 * (observed 2026-12-06), so a missing card list is not treated as broken.
 */
export function findBrokenParts(root: ParentNode, location: { hostname: string; pathname: string }): BrokenPart[] {
  if (!isMarketListPage(location)) return [];
  const layout = root.querySelector(MARKET_LIST_PAGE.layout);
  if (!layout) return ['listLayout'];

  const listedElements = [...layout.querySelectorAll<HTMLElement>(`${MARKET_LIST_PAGE.cardList} > li`)];
  const readableCards = listedElements.filter((listed) => listed.matches(LEGACY_CARD.root) && parseCard(listed) !== null);
  return listedElements.length > 0 && readableCards.length === 0 ? ['itemCards'] : [];
}
