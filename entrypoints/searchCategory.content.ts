import { startSearchCategory } from '@/src/features/searchCategory';
import '@/src/features/searchCategory/searchBar.css';
import '@/src/ui/tokens.css';

export default defineContentScript({
  // The header search box that leads to the market search lives on booth.pm.
  matches: ['*://booth.pm/*'],
  runAt: 'document_idle',
  main(context) {
    context.onInvalidated(startSearchCategory());
  },
});
