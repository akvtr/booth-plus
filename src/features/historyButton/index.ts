import { HEADER } from '@/src/booth/selectors';
import { HISTORY_URL } from '@/src/booth/urls';
import { MESSAGES } from '@/src/ui/messages';
import styles from './historyButton.css?inline';

const HOST_TAG = 'booth-plus-history-button';
const SVG_NAMESPACE = 'http://www.w3.org/2000/svg';
// A clock face with an arrow going back around it: the usual "history" icon, drawn on a 24px grid.
const HISTORY_ICON_PATHS = [
  'M3 12a9 9 0 1 0 2.64-6.36L3 8.27',
  'M3 3v5.27h5.27',
  'M12 7v5l3.5 2',
];

function historyIcon(): SVGSVGElement {
  const svg = document.createElementNS(SVG_NAMESPACE, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  for (const definition of HISTORY_ICON_PATHS) {
    const path = document.createElementNS(SVG_NAMESPACE, 'path');
    path.setAttribute('d', definition);
    svg.append(path);
  }
  return svg;
}

/**
 * Puts a history button left of the heart icon in BOOTH's header, standing in for the hidden
 * "最近見た商品" section. Pages without that header (shop pages, mobile layout) get none.
 * Returns a function that removes it.
 */
export function mountHistoryButton(): () => void {
  const host = document.createElement(HOST_TAG);
  const shadow = host.attachShadow({ mode: 'open' });
  const style = document.createElement('style');
  style.textContent = styles;
  const link = document.createElement('a');
  link.href = HISTORY_URL;
  link.title = MESSAGES.viewHistory;
  link.setAttribute('aria-label', MESSAGES.viewHistory);
  link.append(historyIcon());
  shadow.append(style, link);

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
