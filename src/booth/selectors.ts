// The only place that knows BOOTH's DOM structure. Update here when BOOTH changes its markup.
export const SELECTORS = {
  itemCard: 'li.item-card',
  itemCardThumbnail: '.item-card__thumbnail',
  itemCardBadgeArea: '.l-item-card-badge',
  pagerNextLink: '.pager a[rel="next"]',
} as const;

export const CARD_DATA_ATTRIBUTES = {
  id: 'productId',
  shopSubdomain: 'productBrand',
  name: 'productName',
  price: 'productPrice',
  categoryId: 'productCategory',
} as const;
