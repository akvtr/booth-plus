import { observeCards } from '@/src/booth/card';
import { fetchItemJson } from '@/src/booth/itemJson';
import { fetchItemPageDocument } from '@/src/booth/itemPage';
import { findBrokenParts } from '@/src/booth/pageHealth';
import { MARKET_LIST_PAGE } from '@/src/booth/selectors';
import { getLanguage, getShopSubdomain, sameOriginItemPageUrl } from '@/src/booth/urls';
import { createAvatarCompatibility } from '@/src/features/avatarCompatibility';
import { applyMessageLanguage } from '@/src/features/forceEnglish';
import { createItemBadges } from '@/src/features/itemBadges';
import { mountHistoryButton } from '@/src/features/historyButton';
import { mountInfiniteScroll } from '@/src/features/infiniteScroll';
import { createNgFilter } from '@/src/features/ngFilter';
import { createQuickPreview } from '@/src/features/quickPreview';
import { mountSidePanel } from '@/src/features/quickPreview/sidePanel';
import { createSaleLabels } from '@/src/features/saleLabel';
import { recordSeenItem } from '@/src/features/seenItems';
import { mountShopPageExclusion } from '@/src/features/shopPageExclusion';
import { attachCardMenu } from '@/src/ui/cardMenu';
import { mountExtensionMenu } from '@/src/ui/extensionMenu';
import { wait } from '@/src/wait';

/**
 * Runs every card and menu feature on a page that lists items.
 * Shared by the entrypoints because match patterns cannot exempt one accounts.booth.pm page
 * from the exclusion of the rest.
 */
export async function runItemListPage(context: { onInvalidated(callback: () => void): void }): Promise<void> {
  await applyMessageLanguage(document);
  const currentShop = getShopSubdomain(location.hostname);
  const ngFilter = await createNgFilter({ exemptShopSubdomain: currentShop });
  const itemBadges = await createItemBadges();
  const saleLabels = await createSaleLabels();
  const avatarCompatibility = await createAvatarCompatibility({
    pageUrlFor: (card) => sameOriginItemPageUrl(card.id, card.shopSubdomain, location),
    fetchDocument: fetchItemPageDocument,
    wait,
  });
  const listLayout = document.querySelector<HTMLElement>(MARKET_LIST_PAGE.layout);
  const sidePanel = listLayout ? mountSidePanel(listLayout) : null;
  const quickPreview = createQuickPreview({
    fetchItem: (id) => fetchItemJson(id, getLanguage(location.pathname)),
    compatibleAvatarsFor: (itemId) => avatarCompatibility.compatibleAvatarsFor(itemId),
    sidePanel,
  });
  void recordSeenItem(location.href);

  const stopObserving = observeCards(document.body, (card) => {
    ngFilter.handleCard(card);
    itemBadges.handleCard(card);
    saleLabels.handleCard(card);
    avatarCompatibility.handleCard(card);
    attachCardMenu(card, ngFilter.menuItems);
    quickPreview.handleCard(card);
  });
  const unmountMenu = mountExtensionMenu({
    countExcluded: () => ngFilter.countExcluded(),
    onExcludedChange: (listener) => ngFilter.onFiltered(listener),
    brokenParts: findBrokenParts(document, location),
  });
  const unmountShopExclusion = currentShop ? mountShopPageExclusion(currentShop) : () => {};
  const unmountHistoryButton = mountHistoryButton();
  const unmountInfiniteScroll = await mountInfiniteScroll({
    fetchDocument: fetchItemPageDocument,
    filter: ngFilter,
  });
  context.onInvalidated(() => {
    unmountInfiniteScroll();
    unmountHistoryButton();
    unmountShopExclusion();
    unmountMenu();
    stopObserving();
    ngFilter.dispose();
    itemBadges.dispose();
    saleLabels.dispose();
    avatarCompatibility.dispose();
    quickPreview.dispose();
    sidePanel?.dispose();
  });
}
