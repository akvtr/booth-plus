import { CARD_DATA_ATTRIBUTES, SELECTORS } from './selectors';

export interface ItemCard {
  id: number;
  shopSubdomain: string;
  name: string;
  price: number;
  categoryId: number | null;
  element: HTMLElement;
}

function parseOptionalNumber(value: string | undefined): number | null {
  if (value === undefined || value === '') return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

export function parseCard(element: HTMLElement): ItemCard | null {
  const data = element.dataset;
  const id = parseOptionalNumber(data[CARD_DATA_ATTRIBUTES.id]);
  if (id === null) return null;
  return {
    id,
    shopSubdomain: data[CARD_DATA_ATTRIBUTES.shopSubdomain] ?? '',
    name: data[CARD_DATA_ATTRIBUTES.name] ?? '',
    price: parseOptionalNumber(data[CARD_DATA_ATTRIBUTES.price]) ?? 0,
    categoryId: parseOptionalNumber(data[CARD_DATA_ATTRIBUTES.categoryId]),
    element,
  };
}

function findCards(root: ParentNode): HTMLElement[] {
  const cards = [...root.querySelectorAll<HTMLElement>(SELECTORS.itemCard)];
  if (root instanceof HTMLElement && root.matches(SELECTORS.itemCard)) cards.unshift(root);
  return cards;
}

/**
 * Calls onCard once for every item card currently in root and for every card added later
 * (e.g. by infinite scroll or BOOTH's own client-side rendering).
 * Returns a function that stops observing.
 */
export function observeCards(root: HTMLElement, onCard: (card: ItemCard) => void): () => void {
  const seen = new WeakSet<HTMLElement>();
  const handle = (scope: ParentNode) => {
    for (const element of findCards(scope)) {
      if (seen.has(element)) continue;
      seen.add(element);
      const card = parseCard(element);
      if (card) onCard(card);
    }
  };

  handle(root);
  const observer = new MutationObserver((mutations) => {
    for (const mutation of mutations) {
      for (const node of mutation.addedNodes) {
        if (node instanceof HTMLElement) handle(node);
      }
    }
  });
  observer.observe(root, { childList: true, subtree: true });
  return () => observer.disconnect();
}
