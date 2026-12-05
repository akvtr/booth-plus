import { observeCards } from '@/src/booth/card';
import { getShopSubdomain } from '@/src/booth/urls';
import { createNgFilter } from '@/src/features/ngFilter';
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
    const menuItems = [...ngFilter.menuItems];

    const stopObserving = observeCards(document.body, (card) => {
      ngFilter.handleCard(card);
      attachCardMenu(card, menuItems);
    });
    const unmountMenu = mountExtensionMenu({ countExcluded: () => ngFilter.countExcluded() });
    const unmountShopExclusion = currentShop ? mountShopPageExclusion(currentShop) : () => {};
    context.onInvalidated(() => {
      unmountShopExclusion();
      unmountMenu();
      stopObserving();
      ngFilter.dispose();
    });
  },
});
