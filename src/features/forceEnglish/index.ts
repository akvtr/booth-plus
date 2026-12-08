import { forceEnglishItem } from '@/src/storage/items';
import { useEnglishMessages } from '@/src/ui/messages';

const ENGLISH = 'en';

// Every BOOTH host (booth.pm, shops, accounts) marks the shown language on <html>, while only
// booth.pm carries it in the path (observed 2026-12-08).
export function isEnglishPage(document: Document): boolean {
  return document.documentElement.lang === ENGLISH;
}

export async function shouldForceEnglish(document: Document): Promise<boolean> {
  return isEnglishPage(document) && (await forceEnglishItem.getValue());
}

/** Shows Booth Plus in English on English BOOTH pages when the setting is on. Await before building any UI. */
export async function applyMessageLanguage(document: Document): Promise<void> {
  if (await shouldForceEnglish(document)) useEnglishMessages();
}
