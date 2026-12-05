import { afterEach, describe, expect, it } from 'vitest';
import { observeCards, parseCard, type ItemCard } from '@/src/booth/card';

// Mirrors the data attributes observed on a real search result card (2026-12-05).
function createCard(id: string): HTMLElement {
  const li = document.createElement('li');
  li.className = 'item-card l-card';
  Object.assign(li.dataset, {
    productBrand: 'yamirin',
    productCategory: '215',
    productId: id,
    productName: 'もちふぃった～',
    productPrice: '2500',
  });
  return li;
}

afterEach(() => {
  document.body.innerHTML = '';
});

describe('parseCard', () => {
  it('reads card data attributes', () => {
    const card = parseCard(createCard('7657840'));
    expect(card).toMatchObject({
      id: 7657840,
      shopSubdomain: 'yamirin',
      name: 'もちふぃった～',
      price: 2500,
      categoryId: 215,
    });
  });

  it('returns null without an id', () => {
    expect(parseCard(document.createElement('li'))).toBeNull();
  });
});

describe('observeCards', () => {
  it('handles existing and later-added cards exactly once', async () => {
    const list = document.createElement('ul');
    list.append(createCard('1'));
    document.body.append(list);

    const handled: number[] = [];
    const stop = observeCards(document.body, (card: ItemCard) => handled.push(card.id));

    list.append(createCard('2'));
    list.append(list.firstElementChild!); // re-insertion must not trigger twice
    await new Promise((resolve) => setTimeout(resolve, 0));
    stop();

    expect(handled).toEqual([1, 2]);
  });
});
