import { afterEach, describe, expect, it } from 'vitest';
import { observeCards, parseCard, parsePriceText, type ItemCard } from '@/src/booth/card';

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
      shopName: 'yamirin',
      name: 'もちふぃった～',
      price: 2500,
      categoryId: 215,
    });
  });

  it('prefers the full title over the shortened name attribute', () => {
    const element = createCard('6633647');
    element.dataset.productName = '🎁5周年記念&BLACKFRIDAY特別セー...';
    element.innerHTML =
      '<div class="item-card__title"><a>🎁5周年記念&amp;BLACKFRIDAY特別セール🎁🐰断罪バニー🐰</a></div>';
    expect(parseCard(element)?.name).toBe('🎁5周年記念&BLACKFRIDAY特別セール🎁🐰断罪バニー🐰');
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

// Mirrors the structure of a client-rendered top page card (2026-12-05).
function createModernCard(id: string): HTMLElement {
  const wrapper = document.createElement('div');
  wrapper.className = 'item-card-wrapper';
  wrapper.innerHTML = `
    <div class="relative"><a href="https://booth.pm/ja/items/${id}"><div class="aspect-w-1"><svg><title>Loading...</title></svg></div></a></div>
    <div class="pt-8 text-left">
      <a href="https://booth.pm/ja/browse/3D%E8%A1%A3%E8%A3%85"><div>3D衣装</div></a>
      <a href="https://booth.pm/ja/items/${id}"><div><span class="break-all">【22 avatars】Milk</span></div></a>
      <a href="https://parfait.booth.pm/"><div class="flex"><div></div><div>ParfaIt</div></div></a>
      <div class="flex"><div class="text-primary400 font-bold">¥ 1,200~</div></div>
    </div>`;
  return wrapper;
}

describe('parseCard (client-rendered card)', () => {
  it('reads fields from links and text', () => {
    const element = createModernCard('555');
    const card = parseCard(element);
    expect(card).toMatchObject({
      id: 555,
      shopSubdomain: 'parfait',
      shopName: 'ParfaIt',
      name: '【22 avatars】Milk',
      price: 1200,
      categoryId: null,
    });
    expect(card?.thumbnail).toBe(element.querySelector(':scope > div.relative'));
    expect(card?.priceElement?.textContent).toBe('¥ 1,200~');
  });

  it('waits until links are rendered', async () => {
    const empty = document.createElement('div');
    empty.className = 'item-card-wrapper';
    document.body.append(empty);
    const handled: number[] = [];
    const stop = observeCards(document.body, (card) => handled.push(card.id));
    expect(handled).toEqual([]);

    empty.innerHTML = createModernCard('7').innerHTML;
    await new Promise((resolve) => setTimeout(resolve, 0));
    stop();
    expect(handled).toEqual([7]);
  });
});

it('parsePriceText reads formatted prices', () => {
  expect(parsePriceText('¥ 1,200~')).toBe(1200);
  expect(parsePriceText('無料')).toBeNull();
});

// Mirrors a shop page card (2026-12-05): data-item JSON on a display:contents root.
function createShopCard(id: number): HTMLElement {
  const li = document.createElement('li');
  li.className = 'js-mount-point-shop-item-card contents';
  li.dataset.item = JSON.stringify({
    id,
    name: 'もちふぃった～',
    price: '2,500 JPY',
    shop: { name: 'Nine Gates' },
    tracking_data: { product_brand: 'yamirin', product_price: 2500, product_category: 215 },
  });
  li.innerHTML = '<div class="item"><div class="thumb"><a href="/items/1"></a></div><div class="item-head"><div class="lo-grid"><div class="price">2,500 JPY</div></div></div></div>';
  return li;
}

describe('parseCard (shop page card)', () => {
  it('reads fields from data-item JSON', () => {
    const element = createShopCard(7657840);
    const card = parseCard(element);
    expect(card).toMatchObject({
      id: 7657840,
      shopSubdomain: 'yamirin',
      shopName: 'Nine Gates',
      name: 'もちふぃった～',
      price: 2500,
      categoryId: 215,
    });
    expect(card?.frame).toBe(element.querySelector('.item'));
    expect(card?.thumbnail).toBe(element.querySelector('.thumb'));
    expect(card?.priceElement?.textContent).toBe('2,500 JPY');
  });

  it('returns null for malformed JSON', () => {
    const element = createShopCard(1);
    element.dataset.item = '{';
    expect(parseCard(element)).toBeNull();
  });
});
