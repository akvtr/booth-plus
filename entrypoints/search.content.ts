import { observeCards, type ItemCard } from '@/src/booth/card';

// Features register per-card handlers here as they are implemented (see docs/design.md §8).
const cardHandlers: ((card: ItemCard) => void)[] = [];

export default defineContentScript({
  matches: ['*://booth.pm/*'],
  runAt: 'document_idle',
  main(context) {
    const stopObserving = observeCards(document.body, (card) => {
      for (const handler of cardHandlers) handler(card);
    });
    context.onInvalidated(stopObserving);
  },
});
