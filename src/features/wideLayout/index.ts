import { LEGACY_CARD, MARKET_LIST_PAGE } from '@/src/booth/selectors';
import { wideLayoutWidthsItem, type WideLayoutWidths } from '@/src/storage/items';
import { clampWidth, mountResizeHandles, RESIZE_HANDLE_TAG } from './resizeHandles';

// The slot the layout reserves on its right; the quick preview mounts its side panel there.
export const PREVIEW_PANEL_TAG = 'booth-plus-preview-panel';

// BOOTH shows the filter sidebar from this width (its screen5 breakpoint); narrower pages keep BOOTH's own layout.
const SIDEBAR_MIN_WIDTH = 1368;
// From here the results keep four columns or more beside a panel of the default width.
const PREVIEW_PANEL_MIN_WIDTH = 1600;
// The spread cards grow past BOOTH's 176px, so the spacing grows with them (about 1.2x, on the 8px grid);
// BOOTH's own 24px gutters and 16px card gaps read as cramped at that size.
const PAGE_MARGIN = 48;
// Between the sidebar, the results and the panel; the resize handles fill it.
const COLUMN_GAP = 40;
// The sidebar's own top and bottom margin (my-16), kept while it is pinned.
const SIDEBAR_MARGIN = 16;
// BOOTH's own card width at five columns.
const CARD_MIN_WIDTH = 176;
const CARD_COLUMN_GAP = 24;
const CARD_ROW_GAP = 32;
// Two cards side by side: narrower than this, the results stop reading as a list.
const RESULTS_MIN_WIDTH = CARD_MIN_WIDTH * 2 + CARD_COLUMN_GAP;
// The column widths reach the rules through these, so a drag rewrites one small rule instead of all of them.
const SIDEBAR_WIDTH_PROPERTY = '--bp-sidebar-width';
const PREVIEW_PANEL_WIDTH_PROPERTY = '--bp-preview-panel-width';

function wideLayoutRules(): string {
  const layout = MARKET_LIST_PAGE.layout;
  const cardList = `${layout} ${MARKET_LIST_PAGE.cardList}`;
  const handle = `${layout} > ${RESIZE_HANDLE_TAG}`;
  return `
    ${PREVIEW_PANEL_TAG}, ${RESIZE_HANDLE_TAG} { display: none; }

    @media (min-width: ${SIDEBAR_MIN_WIDTH}px) {
      ${layout} {
        position: relative;
        justify-content: flex-start !important;
        gap: ${COLUMN_GAP}px !important;
        padding: 0 ${PAGE_MARGIN}px;
      }
      /* Pinned below the header; the filters scroll on their own when taller than the window. */
      ${layout} > ${MARKET_LIST_PAGE.filterSidebar} {
        position: sticky;
        top: calc(var(--bp-header-height) + ${SIDEBAR_MARGIN}px);
        align-self: flex-start;
        flex-shrink: 0;
        width: var(${SIDEBAR_WIDTH_PROPERTY}) !important;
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
        column-gap: ${CARD_COLUMN_GAP}px;
        row-gap: ${CARD_ROW_GAP}px;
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

      /* Each handle fills the gap beside its column; a line shows while it is pointed at, dragged or focused. */
      ${handle} {
        display: block;
        position: absolute;
        top: 0;
        bottom: 0;
        z-index: 1;
        width: ${COLUMN_GAP}px;
        cursor: col-resize;
        outline: none;
        touch-action: none;
      }
      ${handle}::after {
        content: '';
        position: absolute;
        top: 0;
        bottom: 0;
        left: 50%;
        width: 2px;
        margin-left: -1px;
      }
      ${handle}:hover::after,
      ${handle}:focus-visible::after,
      ${handle}[data-dragging]::after {
        background: var(--bp-color-badge);
      }
      ${handle}[data-column='sidebar'] {
        left: calc(${PAGE_MARGIN}px + var(${SIDEBAR_WIDTH_PROPERTY}));
      }
      ${handle}[data-column='previewPanel'] {
        display: none;
      }
    }

    @media (min-width: ${PREVIEW_PANEL_MIN_WIDTH}px) {
      ${layout} {
        padding-right: calc(var(${PREVIEW_PANEL_WIDTH_PROPERTY}) + ${PAGE_MARGIN + COLUMN_GAP}px);
      }
      ${layout} > ${PREVIEW_PANEL_TAG} {
        display: block;
        position: absolute;
        top: 0;
        right: ${PAGE_MARGIN}px;
        bottom: 0;
        width: var(${PREVIEW_PANEL_WIDTH_PROPERTY});
      }
      ${handle}[data-column='previewPanel'] {
        display: block;
        right: calc(${PAGE_MARGIN}px + var(${PREVIEW_PANEL_WIDTH_PROPERTY}));
      }
    }
  `;
}

function widthRules(widths: WideLayoutWidths): string {
  return `${MARKET_LIST_PAGE.layout} {
    ${SIDEBAR_WIDTH_PROPERTY}: ${widths.sidebar}px;
    ${PREVIEW_PANEL_WIDTH_PROPERTY}: ${widths.previewPanel}px;
  }`;
}

function appendStyle(text: string): HTMLStyleElement {
  const style = document.createElement('style');
  style.textContent = text;
  // At document_start there may be no <head> yet; a <style> under <html> applies all the same.
  document.documentElement.append(style);
  return style;
}

/**
 * Spreads search and item-list pages across the window: the filter sidebar moves to the left edge and stays in view,
 * the results fill the width with as many columns as fit, and wide windows keep a slot on the right
 * for the quick preview. The sidebar and the slot can be resized by dragging the gaps beside them.
 * Returns a function that restores BOOTH's layout.
 */
export function startWideLayout(): () => void {
  const layoutStyle = appendStyle(wideLayoutRules());
  const widthStyle = appendStyle('');
  const defaults = wideLayoutWidthsItem.fallback;
  let widths = defaults;
  const applyWidths = (next: WideLayoutWidths) => {
    // Stored widths may come from a session with other limits; keep them in range.
    widths = { sidebar: clampWidth('sidebar', next.sidebar), previewPanel: clampWidth('previewPanel', next.previewPanel) };
    widthStyle.textContent = widthRules(widths);
  };
  applyWidths(defaults);

  let changedBeforeRead = false;
  void wideLayoutWidthsItem.getValue().then((stored) => {
    // A change seen first, by the watcher or a drag, is newer than this read.
    if (!changedBeforeRead) applyWidths(stored);
  });
  const unwatch = wideLayoutWidthsItem.watch((stored) => {
    changedBeforeRead = true;
    applyWidths(stored);
  });

  let unmountHandles = () => {};
  const mountHandles = () => {
    const layout = document.querySelector<HTMLElement>(MARKET_LIST_PAGE.layout);
    if (!layout) return;
    unmountHandles = mountResizeHandles(layout, {
      widthOf: (column) => widths[column],
      resize: (column, width) => {
        changedBeforeRead = true;
        applyWidths({ ...widths, [column]: width });
      },
      commit: () => void wideLayoutWidthsItem.setValue(widths),
      reset: (column) => {
        applyWidths({ ...widths, [column]: defaults[column] });
        void wideLayoutWidthsItem.setValue(widths);
      },
      results: () =>
        ([...layout.children].find((child) => child.matches(MARKET_LIST_PAGE.resultsColumn)) as HTMLElement | undefined) ??
        null,
      resultsMinWidth: RESULTS_MIN_WIDTH,
    });
  };
  // The handles go into the page's layout, which exists once the HTML is parsed.
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mountHandles, { once: true });
  else mountHandles();

  return () => {
    document.removeEventListener('DOMContentLoaded', mountHandles);
    unmountHandles();
    unwatch();
    layoutStyle.remove();
    widthStyle.remove();
  };
}
