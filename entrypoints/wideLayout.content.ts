import { applyMessageLanguage } from '@/src/features/forceEnglish';
import { startWideLayout } from '@/src/features/wideLayout';

export default defineContentScript({
  // Search and item-list pages live only on booth.pm.
  matches: ['*://booth.pm/*'],
  // Start before the page paints so the narrow layout never shows first.
  runAt: 'document_start',
  main(context) {
    // Not awaited, so the layout is never held back: the only text, on the resize handles, is
    // written at DOMContentLoaded, long after this storage read settles.
    void applyMessageLanguage(document);
    context.onInvalidated(startWideLayout());
  },
});
