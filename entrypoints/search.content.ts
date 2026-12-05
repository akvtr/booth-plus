import { observeCards } from '@/src/booth/card';
import { createNgFilter } from '@/src/features/ngFilter';
import { attachCardMenu } from '@/src/ui/cardMenu';
import { mountExtensionMenu } from '@/src/ui/extensionMenu';
import '@/src/ui/tokens.css';

export default defineContentScript({
  matches: ['*://booth.pm/*'],
  runAt: 'document_idle',
  async main(context) {
    const ngFilter = await createNgFilter();
    const menuItems = [...ngFilter.menuItems];

    const stopObserving = observeCards(document.body, (card) => {
      ngFilter.handleCard(card);
      attachCardMenu(card, menuItems);
    });
    const unmountMenu = mountExtensionMenu({ countExcluded: () => ngFilter.countExcluded() });
    context.onInvalidated(() => {
      unmountMenu();
      stopObserving();
      ngFilter.dispose();
    });
  },
});
