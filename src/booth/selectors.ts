// The only place that knows BOOTH's DOM structure. Update here when BOOTH changes its markup.

// Server-rendered cards on search/list pages and the "注目商品" sections of the top page.
export const LEGACY_CARD = {
  root: 'li.item-card',
  frame: '.item-card__wrap',
  thumbnail: '.item-card__thumbnail',
  thumbnailImage: '.item-card__thumbnail-image',
  shopName: '.item-card__shop-name',
  title: '.item-card__title',
  // In a flex row with the wish button (observed 2026-12-29).
  price: '.price',
  // Empty in the page's HTML; BOOTH's React fills in the button once the counts have loaded (observed 2026-12-29).
  wishButtonPlace: '.l-item-card-favorite',
  // Its only text is the count, or a label in place of 0.
  wishButton: '.l-item-card-favorite button',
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
  // In a wrapping flex row with the wish button (read from BOOTH's script 2026-12-29).
  price: '.item-head .price',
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

// accounts.booth.pm/orders (purchase history, 20 orders a page) and /orders/{id} (observed 2026-12-05).
// Labels follow the account's display language, so fields are found by structure and value format.
export const ORDERS = {
  orderLink: 'a[href^="/orders/"]',
  // Carries the state as a class: unpaid, paid, completed or cancelled.
  orderState: '.order-state',
  // "Created At: 2026/12/05 12:50:27" / "注文日時: …"
  orderCreatedAt: '.u-tpg-caption2',
  // The item name (observed 2026-12-05 on single-item orders; how BOOTH lists several items is unconfirmed).
  orderItemName: '.u-tpg-caption1',
  nextPageLink: 'a[rel="next"]',
  // Value cells of the detail page's summary (date, order number, payment type, payment amount).
  detailValueCell: '.l-row > .l-col-pc-9',
} as const;

// Item pages: the description and its headed sections, on both booth.pm/{lang}/items/{id}
// and {shop}.booth.pm/items/{id} (their layouts differ, these classes are shared; observed 2026-12-05).
export const ITEM_PAGE = {
  descriptionText: '.autolink, .js-autolink',
} as const;

// Search and item-list pages (/search, /items, /browse): the filter sidebar and the results side by side,
// centered at a fixed width. Found by structure, since the wrappers carry only utility classes (observed 2026-12-05).
export const MARKET_LIST_PAGE = {
  layout: 'main > :has(> * > .container > .l-market-grid)',
  // Children of layout.
  filterSidebar: ':first-child',
  resultsColumn: ':has(> .container > .l-market-grid)',
  // Inside resultsColumn.
  resultsContainer: '.container',
  // Five fixed columns of legacy cards.
  cardList: 'ul.l-cards-5cols',
  // Inside resultsColumn, below the card list; its links are relative to the page (observed 2026-12-06).
  pager: '.pager',
  // Inside pager; missing on the last page.
  nextPageLink: 'a[rel="next"]',
} as const;

export const MAIN_CARD_LIST = `${MARKET_LIST_PAGE.layout} ${MARKET_LIST_PAGE.cardList}`;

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
  // Inside searchBox. Rendered by React, which handles the submit and navigates itself (observed 2026-12-05).
  searchForm: 'form.item-search',
  // The heart icon in the header's icon row; desktop only, like the search box.
  wishListLink: 'a[href*="accounts.booth.pm/wish_lists"]',
} as const;
