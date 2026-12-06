import { describe, expect, it } from 'vitest';
import { findBrokenParts } from '@/src/booth/pageHealth';

const MARKET_HOST = 'booth.pm';
const SEARCH_LOCATION = { hostname: MARKET_HOST, pathname: '/ja/search/VRChat' };

const legacyCard = (id: number) =>
  `<li class="item-card" data-product-id="${id}"><div class="item-card__title">Item ${id}</div></li>`;

// A search page as observed on 2026-12-06, trimmed to the layout and the results column.
function searchPage(results: string, outerTag = 'main'): Document {
  const html = `<${outerTag}><div class="flex">
    <div class="sidebar"></div>
    <div><div class="container"><div class="l-row l-market-grid"><div class="l-col market-items">
      ${results}
      <div class="pager"></div>
    </div></div></div></div>
  </div></${outerTag}>`;
  return new DOMParser().parseFromString(html, 'text/html');
}

const cardList = (items: string) => `<div class="u-mt-400"><ul class="l-cards-5cols">${items}</ul></div>`;

describe('findBrokenParts', () => {
  it('finds nothing on a search page BOOTH has not changed', () => {
    expect(findBrokenParts(searchPage(cardList(legacyCard(1) + legacyCard(2))), SEARCH_LOCATION)).toEqual([]);
  });

  it('treats a search without hits as intact', () => {
    const noHits = '<div class="u-mt-400"><h2 class="page-head">条件に一致する商品は見つかりませんでした。</h2></div>';
    expect(findBrokenParts(searchPage(noHits), SEARCH_LOCATION)).toEqual([]);
  });

  // happy-dom checks only the first step of a nested :has(), so the change is made outside it.
  it('reports the layout when the results grid can no longer be found', () => {
    expect(findBrokenParts(searchPage(cardList(legacyCard(1)), 'section'), SEARCH_LOCATION)).toEqual(['listLayout']);
  });

  it('reports the cards when listed items lose the card class', () => {
    const renamed = '<li class="product-card" data-product-id="1"></li>';
    expect(findBrokenParts(searchPage(cardList(renamed)), SEARCH_LOCATION)).toEqual(['itemCards']);
  });

  it('reports the cards when listed cards lose their item id', () => {
    const withoutId = '<li class="item-card" data-item-id="1"></li>';
    expect(findBrokenParts(searchPage(cardList(withoutId)), SEARCH_LOCATION)).toEqual(['itemCards']);
  });

  it('checks item-list and category pages too', () => {
    const broken = new DOMParser().parseFromString('<main></main>', 'text/html');
    for (const pathname of ['/ja/items', '/items', '/en/browse/3D Models']) {
      expect(findBrokenParts(broken, { hostname: MARKET_HOST, pathname })).toEqual(['listLayout']);
    }
  });

  it('checks nothing on pages without search results', () => {
    const page = new DOMParser().parseFromString('<main></main>', 'text/html');
    expect(findBrokenParts(page, { hostname: MARKET_HOST, pathname: '/ja/items/1234567' })).toEqual([]);
    expect(findBrokenParts(page, { hostname: MARKET_HOST, pathname: '/ja' })).toEqual([]);
    expect(findBrokenParts(page, { hostname: 'someshop.booth.pm', pathname: '/items' })).toEqual([]);
  });
});
