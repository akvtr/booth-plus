import type { ItemCard } from '@/src/booth/card';
import { SHOP_CARD } from '@/src/booth/selectors';
import { settingsItem, type Settings } from '@/src/storage/items';
import './saleGlow.css';

const SALE_GLOW_CLASS = 'bp-sale-glow';

// BOOTH has no discount field on cards or in item JSON (checked 2026-12-05); sellers announce
// sales in the item name instead, e.g. "【ウィンターセール中‼】" or "27％OFF". A bare "OFF" is left
// out because names like "Night_mode:OFF" use it for other things, and "セール終了" marks a past sale.
const SALE_NAME_PATTERN = /セール(?!終了)|\bsale\b|\d+\s*[%％]\s*off|割引|値下げ/i;

export function isSaleItemName(name: string): boolean {
  return SALE_NAME_PATTERN.test(name);
}

export interface SaleGlow {
  handleCard(card: ItemCard): void;
  dispose(): void;
}

/** Surrounds the pictures (or whole cards) of items on sale with a thin, slowly shifting rainbow ring. */
export async function createSaleGlow(): Promise<SaleGlow> {
  let settings: Settings = await settingsItem.getValue();
  let cards: ItemCard[] = [];

  function apply(card: ItemCard): void {
    // Shop page cards join the picture and the text into one rounded card, so the whole card glows;
    // elsewhere the picture stands apart from the text and glows alone.
    const target = card.element.matches(SHOP_CARD.root) ? card.frame : card.thumbnail;
    target.classList.toggle(SALE_GLOW_CLASS, settings.glowSaleItems && isSaleItemName(card.name));
  }

  const unwatch = settingsItem.watch((next) => {
    settings = next;
    cards = cards.filter((card) => card.element.isConnected);
    cards.forEach(apply);
  });

  return {
    handleCard(card) {
      cards.push(card);
      apply(card);
    },
    dispose: unwatch,
  };
}
