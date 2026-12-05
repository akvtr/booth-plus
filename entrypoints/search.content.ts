import { observeCards } from '@/src/booth/card';
import { createNgFilter } from '@/src/features/ngFilter';
import { attachCardMenu } from '@/src/ui/cardMenu';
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
    context.onInvalidated(() => {
      stopObserving();
      ngFilter.dispose();
    });
  },
});
