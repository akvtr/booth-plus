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
  // Inside the thumbnail link, also once the images have loaded (observed 2026-12-05).
  thumbnailPlaceholder: 'svg',
  shopLink: 'a[href*=".booth.pm"]',
  price: '.text-primary400',
} as const;

// Cards on shop pages ({shop}.booth.pm). The root is display:contents, so style the frame instead.
export const SHOP_CARD = {
  root: 'li.js-mount-point-shop-item-card',
  frame: '.item',
  thumbnail: '.thumb',
  // JSON-encoded item summary.
  dataAttribute: 'item',
} as const;

export const ANY_CARD_ROOT = [LEGACY_CARD.root, MODERN_CARD.root, SHOP_CARD.root].join(', ');

export const SHOP_PAGE = {
  followButton: '.shop-global-nav__follow-button button',
  shopName: '.shop-head .shop-name',
} as const;

// accounts.booth.pm/library, /library/gifts, /library/free_downloads
export const LIBRARY = {
  itemLink: 'a[href*="/items/"]',
  nextPageLink: 'a[rel="next"]',
  sectionNav: 'nav.ui-segmented-tablet-nav',
} as const;

// Item pages: the description and its headed sections, on both booth.pm/{lang}/items/{id}
// and {shop}.booth.pm/items/{id} (their layouts differ, these classes are shared; observed 2026-12-05).
export const ITEM_PAGE = {
  descriptionText: '.autolink, .js-autolink',
} as const;

// Top page (booth.pm/{lang}) sections, found by their headings since the sections share classes.
export const TOP_PAGE = {
  // 注目のリンク: event and campaign banners.
  featuredLinksSection: '.market_section:has(> .market-top-custom-small-banners-head)',
} as const;

// Shown under the header across booth.pm pages (top, search, item pages).
export const MARKET_PAGE = {
  // 最近見た商品
  recentlyViewedSection: '.recent_viewed_items_component',
} as const;

export const HEADER = {
  // Hidden below the desktop breakpoint; the menu falls back to a floating button there.
  searchBox: '.item-search-box',
  // The heart icon in the header's icon row; desktop only, like the search box.
  wishListLink: 'a[href*="accounts.booth.pm/wish_lists"]',
} as const;

export const SELECTORS = {
  pagerNextLink: '.pager a[rel="next"]',
} as const;
