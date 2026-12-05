import { startBoothSectionVisibility } from '@/src/features/boothSections';

export default defineContentScript({
  // The sections handled so far are on BOOTH's market pages, which live only on booth.pm.
  matches: ['*://booth.pm/*'],
  // Start before the page paints so a hidden section never shows.
  runAt: 'document_start',
  main(context) {
    context.onInvalidated(startBoothSectionVisibility());
  },
});
