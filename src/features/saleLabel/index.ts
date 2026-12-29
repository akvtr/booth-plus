import type { ItemCard } from '@/src/booth/card';
import { settingsItem } from '@/src/storage/items';
import { element } from '@/src/ui/dom';
import { MESSAGES } from '@/src/ui/messages';
import { parseSaleInformation, type SaleInformation } from './saleInformation';
import './saleLabel.css';

interface SaleLabel {
  // The box that takes the space left beside the price; its width does not depend on its text.
  box: HTMLElement;
  text: HTMLElement;
  price: HTMLElement;
  fullText: string;
}

export interface SaleLabels {
  handleCard(card: ItemCard): void;
  dispose(): void;
}

function formatSaleInformation(information: SaleInformation): string {
  switch (information.type) {
    case 'percentage':
      return MESSAGES.salePercentage(information.percentage);
    case 'amount':
      return MESSAGES.saleAmount(information.yen);
    case 'sale':
      return MESSAGES.saleWithoutDiscount;
  }
}

/** Shortens labels that do not fit beside their price, and hides those that still do not. */
function fitLabels(labels: readonly SaleLabel[]): void {
  // Written and measured in turns for all labels at once, so the page is laid out a fixed number of times.
  const findOverflowing = (candidates: readonly SaleLabel[]) =>
    candidates.filter(({ box }) => box.scrollWidth > box.clientWidth);

  const priceStyles = labels.map(({ price }) => {
    const { fontFamily, fontSize, lineHeight } = getComputedStyle(price);
    return { fontFamily, fontSize, lineHeight };
  });
  labels.forEach(({ box, text, fullText }, index) => {
    Object.assign(box.style, priceStyles[index], { visibility: '' });
    text.textContent = fullText;
  });
  const tooLong = findOverflowing(labels);
  tooLong.forEach(({ text }) => (text.textContent = MESSAGES.saleWithoutDiscount));
  findOverflowing(tooLong).forEach(({ box }) => (box.style.visibility = 'hidden'));
}

/** Shows the sale announced in an item's name beside its price. */
export async function createSaleLabels(): Promise<SaleLabels> {
  let isShown = (await settingsItem.getValue()).showSaleLabels;
  let cards: ItemCard[] = [];
  const labels = new Map<Element, SaleLabel>();

  // Reports each label once when it is added, before it is painted, and again when its space changes,
  // e.g. when BOOTH fills in the wish button.
  const resizeObserver = new ResizeObserver((entries) => {
    fitLabels(entries.flatMap(({ target }) => labels.get(target) ?? []));
  });

  function addLabel({ name, priceElement }: ItemCard): void {
    const information = parseSaleInformation(name);
    if (!priceElement || !information) return;
    const fullText = formatSaleInformation(information);
    const text = element('span', { className: 'bp-sale-label__text', textContent: fullText });
    const box = element('span', { className: 'bp-sale-label' }, [text]);
    priceElement.after(box);
    labels.set(box, { box, text, price: priceElement, fullText });
    resizeObserver.observe(box);
  }

  function removeLabels(): void {
    resizeObserver.disconnect();
    labels.forEach(({ box }) => box.remove());
    labels.clear();
  }

  const unwatch = settingsItem.watch(({ showSaleLabels }) => {
    if (showSaleLabels === isShown) return;
    isShown = showSaleLabels;
    cards = cards.filter((card) => card.element.isConnected);
    if (isShown) cards.forEach(addLabel);
    else removeLabels();
  });

  return {
    handleCard(card) {
      cards.push(card);
      if (isShown) addLabel(card);
    },
    dispose() {
      unwatch();
      removeLabels();
    },
  };
}
