import { HEADER } from '@/src/booth/selectors';
import { HISTORY_URL } from '@/src/booth/urls';
import { createShadowHost, svgIcon } from '@/src/ui/dom';
import { MESSAGES } from '@/src/ui/messages';
import styles from './historyButton.css?inline';

const HOST_TAG = 'booth-plus-history-button';
const HISTORY_ICON_VIEW_BOX = '0 0 24 24';
// A clock face with an arrow going back around it: the usual "history" icon, drawn on a 24px grid.
const HISTORY_ICON_PATHS = [
  'M3 12a9 9 0 1 0 2.64-6.36L3 8.27',
  'M3 3v5.27h5.27',
  'M12 7v5l3.5 2',
];

/**
 * Puts a history button left of the heart icon in BOOTH's header, standing in for the hidden
 * "最近見た商品" section. Pages without that header (shop pages, mobile layout) get none.
 * Returns a function that removes it.
 */
export function mountHistoryButton(): () => void {
  const { host, shadow } = createShadowHost(HOST_TAG, styles);
  const link = document.createElement('a');
  link.href = HISTORY_URL;
  link.title = MESSAGES.viewHistory;
  link.setAttribute('aria-label', MESSAGES.viewHistory);
  link.append(svgIcon(HISTORY_ICON_VIEW_BOX, HISTORY_ICON_PATHS));
  shadow.append(link);

  function place(): void {
    const wishListLink = document.querySelector(HEADER.wishListLink);
    if (wishListLink && wishListLink.previousElementSibling !== host) wishListLink.before(host);
  }

  place();
  // BOOTH renders the header with React: it can appear after us or be re-rendered without our host.
  let placeScheduled = false;
  const observer = new MutationObserver(() => {
    if (host.isConnected || placeScheduled) return;
    placeScheduled = true;
    requestAnimationFrame(() => {
      placeScheduled = false;
      place();
    });
  });
  observer.observe(document.body, { childList: true, subtree: true });

  return () => {
    observer.disconnect();
    host.remove();
  };
}
