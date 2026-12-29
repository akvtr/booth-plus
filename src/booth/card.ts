import { ANY_CARD_ROOT, LEGACY_CARD, LEGACY_CARD_DATA_ATTRIBUTES, MODERN_CARD, SHOP_CARD } from './selectors';
import { parseItemId } from './urls';

export interface ItemCard {
  id: number;
  shopSubdomain: string;
  // Display name; falls back to the subdomain when the shop name element is missing.
  shopName: string;
  name: string;
  price: number;
  categoryId: number | null;
  // Outermost card element (grid/list item): hide or dim this.
  element: HTMLElement;
  // The visible card box, excluding grid gutters: overlay this.
  frame: HTMLElement;
  // Thumbnail box: anchor card controls to this.
  thumbnail: HTMLElement;
  // The price text; null when the card shows none.
  priceElement: HTMLElement | null;
}

function parseOptionalNumber(value: string | undefined | null): number | null {
  if (value === undefined || value === null || value === '') return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function parseLegacyCard(element: HTMLElement): ItemCard | null {
  const data = element.dataset;
  const id = parseOptionalNumber(data[LEGACY_CARD_DATA_ATTRIBUTES.id]);
  if (id === null) return null;
  const shopSubdomain = data[LEGACY_CARD_DATA_ATTRIBUTES.shopSubdomain] ?? '';
  const shopName = element.querySelector(LEGACY_CARD.shopName)?.textContent?.trim();
  // On search pages the name attribute is cut short with "..." (observed 2026-12-05), so the
  // title text, which holds the full name, comes first.
  const title = element.querySelector(LEGACY_CARD.title)?.textContent?.trim();
  return {
    id,
    shopSubdomain,
    shopName: shopName || shopSubdomain,
    name: title || (data[LEGACY_CARD_DATA_ATTRIBUTES.name] ?? ''),
    price: parseOptionalNumber(data[LEGACY_CARD_DATA_ATTRIBUTES.price]) ?? 0,
    categoryId: parseOptionalNumber(data[LEGACY_CARD_DATA_ATTRIBUTES.categoryId]),
    element,
    frame: element.querySelector<HTMLElement>(LEGACY_CARD.frame) ?? element,
    thumbnail: element.querySelector<HTMLElement>(LEGACY_CARD.thumbnail) ?? element,
    priceElement: element.querySelector<HTMLElement>(LEGACY_CARD.price),
  };
}

/** Reads the first integer in text such as "¥ 1,200~". */
export function parsePriceText(text: string): number | null {
  const match = /\d[\d,]*/.exec(text);
  return match ? Number(match[0].replaceAll(',', '')) : null;
}

function parseModernCard(element: HTMLElement): ItemCard | null {
  const itemLinks = [...element.querySelectorAll<HTMLAnchorElement>(MODERN_CARD.itemLink)];
  const firstLink = itemLinks[0];
  const id = firstLink ? parseItemId(firstLink.href) : null;
  if (id === null) return null;

  const shopLink = element.querySelector<HTMLAnchorElement>(MODERN_CARD.shopLink);
  let shopSubdomain = '';
  if (shopLink) {
    try {
      shopSubdomain = new URL(shopLink.href).hostname.split('.')[0] ?? '';
    } catch {
      // Leave empty: shop rules simply won't match this card.
    }
  }
  const shopName = shopLink?.textContent?.trim();
  // The thumbnail link's only text is its loading placeholder's SVG <title> ("Loading..."); the
  // title link holds the name.
  const name = itemLinks
    .filter((link) => !link.querySelector(MODERN_CARD.thumbnailPlaceholder))
    .map((link) => link.textContent?.trim() ?? '')
    .find((text) => text !== '');

  const priceElement = element.querySelector<HTMLElement>(MODERN_CARD.price);

  return {
    id,
    shopSubdomain,
    shopName: shopName || shopSubdomain,
    name: name ?? '',
    price: parsePriceText(priceElement?.textContent ?? '') ?? 0,
    categoryId: null,
    element,
    frame: element,
    thumbnail: element.querySelector<HTMLElement>(MODERN_CARD.thumbnail) ?? element,
    priceElement,
  };
}

// Subset of the shop card's data-item JSON (observed 2026-12-05).
interface ShopCardData {
  id?: number;
  name?: string;
  shop?: { name?: string };
  tracking_data?: { product_brand?: string; product_price?: number; product_category?: number };
}

function parseShopCard(element: HTMLElement): ItemCard | null {
  let data: ShopCardData;
  try {
    data = JSON.parse(element.dataset[SHOP_CARD.dataAttribute] ?? '') as ShopCardData;
  } catch {
    return null;
  }
  if (typeof data.id !== 'number') return null;
  const frame = element.querySelector<HTMLElement>(SHOP_CARD.frame);
  if (!frame) return null;
  const shopSubdomain = data.tracking_data?.product_brand ?? '';
  return {
    id: data.id,
    shopSubdomain,
    shopName: data.shop?.name || shopSubdomain,
    name: data.name ?? '',
    price: data.tracking_data?.product_price ?? 0,
    categoryId: data.tracking_data?.product_category ?? null,
    element,
    frame,
    thumbnail: frame.querySelector<HTMLElement>(SHOP_CARD.thumbnail) ?? frame,
    priceElement: frame.querySelector<HTMLElement>(SHOP_CARD.price),
  };
}

export function parseCard(element: HTMLElement): ItemCard | null {
  if (element.matches(LEGACY_CARD.root)) return parseLegacyCard(element);
  if (element.matches(MODERN_CARD.root)) return parseModernCard(element);
  if (element.matches(SHOP_CARD.root)) return parseShopCard(element);
  return null;
}

function findCards(root: ParentNode): HTMLElement[] {
  const cards = [...root.querySelectorAll<HTMLElement>(ANY_CARD_ROOT)];
  if (root instanceof HTMLElement && root.matches(ANY_CARD_ROOT)) cards.unshift(root);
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
      const card = parseCard(element);
      // Client-rendered cards may be inserted before their links are filled in; retry on later mutations.
      if (!card) continue;
      seen.add(element);
      onCard(card);
    }
  };

  handle(root);
  const observer = new MutationObserver((mutations) => {
    for (const mutation of mutations) {
      for (const node of mutation.addedNodes) {
        if (!(node instanceof HTMLElement)) continue;
        handle(node);
        // A link added inside a not-yet-parsed card completes it.
        const enclosingCard = node.parentElement?.closest<HTMLElement>(ANY_CARD_ROOT);
        if (enclosingCard) handle(enclosingCard);
      }
    }
  });
  observer.observe(root, { childList: true, subtree: true });
  return () => observer.disconnect();
}
