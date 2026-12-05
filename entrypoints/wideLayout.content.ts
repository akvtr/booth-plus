import { startWideLayout } from '@/src/features/wideLayout';

export default defineContentScript({
  // Search and item-list pages live only on booth.pm.
  matches: ['*://booth.pm/*'],
  // Start before the page paints so the narrow layout never shows first.
  runAt: 'document_start',
  main(context) {
    context.onInvalidated(startWideLayout());
  },
});
