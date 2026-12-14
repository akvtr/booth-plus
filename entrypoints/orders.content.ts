import { applyMessageLanguage } from '@/src/features/forceEnglish';
import { ORDERS_PATH } from '@/src/features/purchaseTotal/orderHistory';
import { mountPurchaseTotalPanel } from '@/src/features/purchaseTotal/purchaseTotalPanel';
import '@/src/ui/tokens.css';

export default defineContentScript({
  matches: ['*://accounts.booth.pm/orders*'],
  runAt: 'document_idle',
  async main(context) {
    // The pattern also matches order detail pages, which have no history to total.
    if (location.pathname.replace(/\/+$/, '') !== ORDERS_PATH) return;
    await applyMessageLanguage(document);
    context.onInvalidated(mountPurchaseTotalPanel());
  },
});
