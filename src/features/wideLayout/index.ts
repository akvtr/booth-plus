import { LEGACY_CARD, MARKET_LIST_PAGE } from '@/src/booth/selectors';

// BOOTH shows the filter sidebar from this width (its screen5 breakpoint); narrower pages keep BOOTH's own layout.
const SIDEBAR_MIN_WIDTH = 1368;
// BOOTH's gap between the sidebar and the results, reused for the page edges.
const PAGE_GUTTER = 24;
// The sidebar's own top and bottom margin (my-16), kept while it is pinned.
const SIDEBAR_MARGIN = 16;
// BOOTH's own card width and spacing at five columns.
const CARD_MIN_WIDTH = 176;
const CARD_GAP = 16;

function wideLayoutRules(): string {
  const layout = MARKET_LIST_PAGE.layout;
  const cardList = `${layout} ${MARKET_LIST_PAGE.cardList}`;
  return `
    @media (min-width: ${SIDEBAR_MIN_WIDTH}px) {
      ${layout} {
        justify-content: flex-start !important;
        padding: 0 ${PAGE_GUTTER}px;
      }
      /* Pinned below the header; the filters scroll on their own when taller than the window. */
      ${layout} > ${MARKET_LIST_PAGE.filterSidebar} {
        position: sticky;
        top: calc(var(--bp-header-height) + ${SIDEBAR_MARGIN}px);
        align-self: flex-start;
        max-height: calc(100vh - var(--bp-header-height) - ${SIDEBAR_MARGIN * 2}px);
        overflow-y: auto;
        scrollbar-width: thin;
      }
      ${layout} > ${MARKET_LIST_PAGE.resultsColumn} {
        flex: 1 1 0;
        min-width: 0;
      }
      ${layout} ${MARKET_LIST_PAGE.resultsContainer} {
        width: auto !important;
        max-width: none !important;
      }
      ${cardList} {
        display: grid !important;
        grid-template-columns: repeat(auto-fill, minmax(${CARD_MIN_WIDTH}px, 1fr));
        gap: ${CARD_GAP}px;
        margin: 0 !important;
      }
      ${cardList} > ${LEGACY_CARD.root} {
        width: auto !important;
        max-width: none !important;
        padding: 0 !important;
      }
      ${cardList} ${LEGACY_CARD.thumbnail},
      ${cardList} ${LEGACY_CARD.thumbnailImage} {
        width: 100% !important;
        height: auto !important;
        aspect-ratio: 1;
      }
    }
  `;
}

/**
 * Spreads search and item-list pages across the window: the filter sidebar moves to the left edge and stays in view,
 * and the results fill the width with as many columns as fit. Returns a function that restores BOOTH's layout.
 */
export function startWideLayout(): () => void {
  const style = document.createElement('style');
  style.textContent = wideLayoutRules();
  // At document_start there may be no <head> yet; a <style> under <html> applies all the same.
  document.documentElement.append(style);
  return () => style.remove();
}
