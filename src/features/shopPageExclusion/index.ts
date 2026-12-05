import { SHOP_PAGE } from '@/src/booth/selectors';
import { ngRulesItem } from '@/src/storage/items';
import { addExcludedShop, removeExcludedShop } from '@/src/storage/ngRules';
import { MESSAGES } from '@/src/ui/messages';
import styles from './shopPageExclusion.css?inline';

const HOST_TAG = 'booth-plus-shop-exclusion';
const MATCH_HEIGHT_PROPERTY = '--bp-match-height';

function isExcluded(shopSubdomains: readonly string[], subdomain: string): boolean {
  return shopSubdomains.some((shop) => shop.toLowerCase() === subdomain);
}

/**
 * Adds an exclude/unexclude toggle next to the follow button on a shop's own page.
 * Returns a function that removes it.
 */
export function mountShopPageExclusion(shopSubdomain: string): () => void {
  const subdomain = shopSubdomain.toLowerCase();
  const host = document.createElement(HOST_TAG);
  const shadow = host.attachShadow({ mode: 'open' });
  const style = document.createElement('style');
  style.textContent = styles;
  const button = document.createElement('button');
  button.type = 'button';
  const mark = document.createElement('span');
  mark.className = 'mark';
  mark.textContent = MESSAGES.brandMark;
  const label = document.createElement('span');
  button.append(mark, label);
  shadow.append(style, button);

  let excluded = false;
  function render(): void {
    button.setAttribute('aria-pressed', String(excluded));
    label.textContent = excluded ? MESSAGES.removeNgRule : MESSAGES.excludeShop;
  }

  button.addEventListener('click', () => {
    if (excluded) {
      void removeExcludedShop(subdomain);
      return;
    }
    const shopName =
      document.querySelector(SHOP_PAGE.shopName)?.textContent?.trim() || subdomain;
    void addExcludedShop(subdomain, shopName);
  });

  void ngRulesItem.getValue().then((rules) => {
    excluded = isExcluded(rules.shopSubdomains, subdomain);
    render();
  });
  const unwatchRules = ngRulesItem.watch((rules) => {
    excluded = isExcluded(rules.shopSubdomains, subdomain);
    render();
  });
  render();

  /**
   * The follow button carries theme-specific margins, so no CSS alignment matches it on every shop.
   * Measure the remaining vertical offset and close it with a transform, which does not affect layout.
   */
  function alignWith(followButton: Element): void {
    host.style.setProperty(MATCH_HEIGHT_PROPERTY, `${followButton.getBoundingClientRect().height}px`);
    host.style.transform = '';
    const offset = followButton.getBoundingClientRect().top - host.getBoundingClientRect().top;
    host.style.transform = offset === 0 ? '' : `translateY(${offset}px)`;
  }

  function place(): void {
    const followButton = document.querySelector(SHOP_PAGE.followButton);
    if (!followButton) return;
    if (followButton.nextElementSibling !== host) followButton.after(host);
    alignWith(followButton);
  }

  place();
  // The follow button is mounted by BOOTH's scripts and may appear or re-render after us.
  const observer = new MutationObserver(() => {
    if (!host.isConnected) place();
  });
  observer.observe(document.body, { childList: true, subtree: true });
  // Web fonts and window width can change the follow button's line box after the first measurement.
  const onLayoutChange = () => {
    if (host.isConnected) place();
  };
  window.addEventListener('resize', onLayoutChange);
  void document.fonts?.ready.then(onLayoutChange);

  return () => {
    window.removeEventListener('resize', onLayoutChange);
    observer.disconnect();
    unwatchRules();
    host.remove();
  };
}
