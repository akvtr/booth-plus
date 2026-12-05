import { LEGACY_CARD, MARKET_LIST_PAGE } from '@/src/booth/selectors';

// The slot the layout reserves on its right; the quick preview mounts its side panel there.
export const PREVIEW_PANEL_TAG = 'booth-plus-preview-panel';

// BOOTH shows the filter sidebar from this width (its screen5 breakpoint); narrower pages keep BOOTH's own layout.
const SIDEBAR_MIN_WIDTH = 1368;
// From here the results keep four columns or more beside the panel.
const PREVIEW_PANEL_MIN_WIDTH = 1600;
const PREVIEW_PANEL_WIDTH = 400;
// BOOTH's gap between the sidebar and the results, reused for the page edges and the panel.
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
    ${PREVIEW_PANEL_TAG} { display: none; }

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

    @media (min-width: ${PREVIEW_PANEL_MIN_WIDTH}px) {
      ${layout} {
        position: relative;
        padding-right: ${PREVIEW_PANEL_WIDTH + PAGE_GUTTER * 2}px;
      }
      ${layout} > ${PREVIEW_PANEL_TAG} {
        display: block;
        position: absolute;
        top: 0;
        right: ${PAGE_GUTTER}px;
        bottom: 0;
        width: ${PREVIEW_PANEL_WIDTH}px;
      }
    }
  `;
}

/**
 * Spreads search and item-list pages across the window: the filter sidebar moves to the left edge and stays in view,
 * the results fill the width with as many columns as fit, and wide windows keep a slot on the right
 * for the quick preview. Returns a function that restores BOOTH's layout.
 */
export function startWideLayout(): () => void {
  const style = document.createElement('style');
  style.textContent = wideLayoutRules();
  // At document_start there may be no <head> yet; a <style> under <html> applies all the same.
  document.documentElement.append(style);
  return () => style.remove();
}
