import { startDarkMode } from '@/src/features/darkMode';

export default defineContentScript({
  matches: ['*://booth.pm/*', '*://*.booth.pm/*'],
  // Start before the page paints so a dark page does not flash white first.
  runAt: 'document_start',
  main(context) {
    context.onInvalidated(startDarkMode());
  },
});
