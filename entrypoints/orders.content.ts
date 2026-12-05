import { ORDERS_PATH } from '@/src/features/purchaseTotal/orderHistory';
import { mountPurchaseTotalPanel } from '@/src/features/purchaseTotal/purchaseTotalPanel';
import '@/src/ui/tokens.css';

export default defineContentScript({
  matches: ['*://accounts.booth.pm/orders*'],
  runAt: 'document_idle',
  main(context) {
    // The pattern also matches order detail pages, which have no history to total.
    if (location.pathname.replace(/\/+$/, '') !== ORDERS_PATH) return;
    context.onInvalidated(mountPurchaseTotalPanel());
  },
});
