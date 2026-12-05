import { observeCards } from '@/src/booth/card';
import { fetchItemJson } from '@/src/booth/itemJson';
import { fetchItemPageDocument } from '@/src/booth/itemPage';
import { getLanguage, getShopSubdomain, sameOriginItemPageUrl } from '@/src/booth/urls';
import { createAvatarCompatibility } from '@/src/features/avatarCompatibility';
import { createItemBadges } from '@/src/features/itemBadges';
import { mountHistoryButton } from '@/src/features/historyButton';
import { createNgFilter } from '@/src/features/ngFilter';
import { createQuickPreview } from '@/src/features/quickPreview';
import { createSaleGlow } from '@/src/features/saleGlow';
import { recordSeenItem } from '@/src/features/seenItems';
import { mountShopPageExclusion } from '@/src/features/shopPageExclusion';
import { attachCardMenu } from '@/src/ui/cardMenu';
import { mountExtensionMenu } from '@/src/ui/extensionMenu';
import '@/src/ui/tokens.css';

export default defineContentScript({
  matches: ['*://booth.pm/*', '*://*.booth.pm/*'],
  // Account and seller-admin pages have no item lists to filter.
  excludeMatches: ['*://accounts.booth.pm/*', '*://manage.booth.pm/*'],
  runAt: 'document_idle',
  async main(context) {
    const currentShop = getShopSubdomain(location.hostname);
    const ngFilter = await createNgFilter({ exemptShopSubdomain: currentShop });
    const itemBadges = await createItemBadges();
    const saleGlow = await createSaleGlow();
    const avatarCompatibility = await createAvatarCompatibility({
      pageUrlFor: (card) => sameOriginItemPageUrl(card.id, card.shopSubdomain, location),
      fetchDocument: fetchItemPageDocument,
      wait: (milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds)),
    });
    const quickPreview = createQuickPreview({
      fetchItem: (id) => fetchItemJson(id, getLanguage(location.pathname)),
      compatibleAvatarsFor: (itemId) => avatarCompatibility.compatibleAvatarsFor(itemId),
    });
    const menuItems = [...ngFilter.menuItems];
    void recordSeenItem(location.href);

    const stopObserving = observeCards(document.body, (card) => {
      ngFilter.handleCard(card);
      itemBadges.handleCard(card);
      saleGlow.handleCard(card);
      avatarCompatibility.handleCard(card);
      attachCardMenu(card, menuItems);
      quickPreview.handleCard(card);
    });
    const unmountMenu = mountExtensionMenu({ countExcluded: () => ngFilter.countExcluded() });
    const unmountShopExclusion = currentShop ? mountShopPageExclusion(currentShop) : () => {};
    const unmountHistoryButton = mountHistoryButton();
    context.onInvalidated(() => {
      unmountHistoryButton();
      unmountShopExclusion();
      unmountMenu();
      stopObserving();
      ngFilter.dispose();
      itemBadges.dispose();
      saleGlow.dispose();
      avatarCompatibility.dispose();
      quickPreview.dispose();
    });
  },
});
