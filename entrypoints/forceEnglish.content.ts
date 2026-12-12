import { shouldForceEnglish, startLeftoverTranslation } from '@/src/features/forceEnglish';

export default defineContentScript({
  // The untranslated Japanese found so far is on booth.pm; shop and accounts pages had none (2026-12-08).
  matches: ['*://booth.pm/*'],
  // Start before the page paints so the Japanese is replaced as it is parsed instead of after it shows.
  runAt: 'document_start',
  async main(context) {
    if (!(await shouldForceEnglish(document))) return;
    context.onInvalidated(startLeftoverTranslation(document));
  },
});
