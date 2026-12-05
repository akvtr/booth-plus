import { ITEM_PAGE } from './selectors';

// Shorter digit runs in descriptions are prices, dates and versions; item ids of avatars are far longer.
const MIN_ITEM_ID_DIGITS = 5;
const NUMBER_PATTERN = new RegExp(String.raw`\d{${MIN_ITEM_ID_DIGITS},}`, 'g');

/**
 * Numbers written in an item's description, including those in link URLs.
 * Sellers list compatible avatars by their item URL or id, so this is matched against owned avatar ids.
 */
export function extractDescriptionNumbers(document: Document): number[] {
  const numbers = new Set<number>();
  for (const element of document.querySelectorAll(ITEM_PAGE.descriptionText)) {
    const hrefs = [...element.querySelectorAll('a')].map((link) => link.getAttribute('href') ?? '');
    for (const text of [element.textContent ?? '', ...hrefs]) {
      for (const match of text.matchAll(NUMBER_PATTERN)) numbers.add(Number(match[0]));
    }
  }
  return [...numbers];
}

export async function fetchItemPageDocument(url: string): Promise<Document> {
  const response = await fetch(url, { credentials: 'include' });
  if (!response.ok) throw new Error(`Failed to load ${url}: HTTP ${response.status}`);
  return new DOMParser().parseFromString(await response.text(), 'text/html');
}
