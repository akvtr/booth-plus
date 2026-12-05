import { observeCards } from '@/src/booth/card';
import { getShopSubdomain } from '@/src/booth/urls';
import { createItemBadges } from '@/src/features/itemBadges';
import { createNgFilter } from '@/src/features/ngFilter';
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
    const menuItems = [...ngFilter.menuItems];
    void recordSeenItem(location.href);

    const stopObserving = observeCards(document.body, (card) => {
      ngFilter.handleCard(card);
      itemBadges.handleCard(card);
      attachCardMenu(card, menuItems);
    });
    const unmountMenu = mountExtensionMenu({ countExcluded: () => ngFilter.countExcluded() });
    const unmountShopExclusion = currentShop ? mountShopPageExclusion(currentShop) : () => {};
    context.onInvalidated(() => {
      unmountShopExclusion();
      unmountMenu();
      stopObserving();
      ngFilter.dispose();
      itemBadges.dispose();
    });
  },
});
