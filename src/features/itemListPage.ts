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

/**
 * Runs every card and menu feature on a page that lists items.
 * Shared by the entrypoints because match patterns cannot exempt one accounts.booth.pm page
 * from the exclusion of the rest.
 */
export async function runItemListPage(context: { onInvalidated(callback: () => void): void }): Promise<void> {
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
}
