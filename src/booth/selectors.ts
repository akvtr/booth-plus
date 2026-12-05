// The only place that knows BOOTH's DOM structure. Update here when BOOTH changes its markup.

// Server-rendered cards on search/list pages and the "注目商品" sections of the top page.
export const LEGACY_CARD = {
  root: 'li.item-card',
  frame: '.item-card__wrap',
  thumbnail: '.item-card__thumbnail',
  shopName: '.item-card__shop-name',
} as const;

export const LEGACY_CARD_DATA_ATTRIBUTES = {
  id: 'productId',
  shopSubdomain: 'productBrand',
  name: 'productName',
  price: 'productPrice',
  categoryId: 'productCategory',
} as const;

// Client-rendered cards (e.g. top page "フォローしているショップの新着", "あなたにおすすめの商品").
// They carry no data attributes, so fields are read from links and text.
export const MODERN_CARD = {
  root: 'div.item-card-wrapper',
  thumbnail: ':scope > div.relative',
  itemLink: 'a[href*="/items/"]',
  shopLink: 'a[href*=".booth.pm"]',
  price: '.text-primary400',
} as const;

export const ANY_CARD_ROOT = `${LEGACY_CARD.root}, ${MODERN_CARD.root}`;

export const HEADER = {
  // Hidden below the desktop breakpoint; the menu falls back to a floating button there.
  searchBox: '.item-search-box',
} as const;

export const SELECTORS = {
  pagerNextLink: '.pager a[rel="next"]',
} as const;
