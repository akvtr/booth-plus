import { forceEnglishItem } from '@/src/storage/items';
import { useEnglishMessages } from '@/src/ui/messages';
import { translateLeftover } from './translations';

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

const TRANSLATED_ATTRIBUTES = ['placeholder'];

function translateTextNode(node: Text): void {
  const translated = translateLeftover(node.data);
  if (translated !== null) node.data = translated;
}

function translateAttributes(element: Element): void {
  for (const name of TRANSLATED_ATTRIBUTES) {
    const value = element.getAttribute(name);
    const translated = value === null ? null : translateLeftover(value);
    if (translated !== null) element.setAttribute(name, translated);
  }
}

function translateSubtree(root: Node): void {
  if (root instanceof Text) {
    translateTextNode(root);
    return;
  }
  if (!(root instanceof Element)) return;
  translateAttributes(root);
  const attributeSelector = TRANSLATED_ATTRIBUTES.map((name) => `[${name}]`).join(',');
  root.querySelectorAll(attributeSelector).forEach(translateAttributes);
  const walker = root.ownerDocument.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node !== null; node = walker.nextNode()) translateTextNode(node as Text);
}

/**
 * Replaces the Japanese that English BOOTH leaves in its own interface, including text React writes
 * later and the tab title. Returns a function that stops; text already replaced stays English.
 */
export function startLeftoverTranslation(document: Document): () => void {
  translateSubtree(document.documentElement);
  // Our own writes come back as mutations, but translated text no longer matches, so they settle at once.
  const observer = new MutationObserver((records) => {
    for (const record of records) {
      if (record.type === 'childList') record.addedNodes.forEach(translateSubtree);
      else if (record.type === 'characterData') translateTextNode(record.target as Text);
      else if (record.target instanceof Element) translateAttributes(record.target);
    }
  });
  observer.observe(document.documentElement, {
    childList: true,
    subtree: true,
    characterData: true,
    attributes: true,
    attributeFilter: TRANSLATED_ATTRIBUTES,
  });
  return () => observer.disconnect();
}
