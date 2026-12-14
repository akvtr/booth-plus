import type { ItemJson } from '@/src/booth/itemJson';
import type { OwnedAvatar } from '@/src/storage/ownedAvatars';
import { element, svgIcon } from '@/src/ui/dom';
import { LINE_ICON_VIEW_BOX, NEXT_ICON_PATHS, PREVIOUS_ICON_PATHS } from '@/src/ui/icons';
import { MESSAGES } from '@/src/ui/messages';

export const PREVIEW_TITLE_ID = 'preview-title';

export interface Gallery {
  root: HTMLElement;
  show(index: number): void;
  step(offset: number): void;
}

/** Main picture with previous/next buttons and a strip of thumbnails to pick from. Clicking the picture enlarges it. */
function buildGallery(item: ItemJson, onZoom: (index: number) => void): Gallery {
  const images = item.images;
  const main = element('img', { className: 'gallery-main', alt: item.name });
  const zoom = element('button', { type: 'button', className: 'gallery-zoom' }, [main]);
  zoom.setAttribute('aria-label', MESSAGES.zoomImage);
  zoom.addEventListener('click', () => onZoom(current));
  const position = element('span', { className: 'gallery-position' });
  const thumbnails = images.map((image, index) => {
    const button = element('button', { type: 'button', className: 'gallery-thumbnail' }, [
      element('img', { src: image.resized, alt: '' }),
    ]);
    button.setAttribute('aria-label', MESSAGES.showImage(index + 1));
    button.addEventListener('click', () => gallery.show(index));
    return button;
  });

  let current = 0;
  const gallery: Gallery = {
    root: element('div', { className: 'gallery' }),
    show(index) {
      if (images.length === 0) return;
      current = (index + images.length) % images.length;
      main.src = images[current]!.original;
      position.textContent = MESSAGES.imagePosition(current + 1, images.length);
      thumbnails.forEach((button, buttonIndex) =>
        button.setAttribute('aria-current', String(buttonIndex === current)),
      );
    },
    step(offset) {
      gallery.show(current + offset);
    },
  };

  if (images.length === 0) return gallery;
  const stage = element('div', { className: 'gallery-stage' }, [zoom]);
  if (images.length > 1) {
    const arrow = (label: string, iconPaths: readonly string[], offset: number, className: string) => {
      const button = element('button', { type: 'button', className: `gallery-arrow ${className}` }, [
        svgIcon(LINE_ICON_VIEW_BOX, iconPaths),
      ]);
      button.setAttribute('aria-label', label);
      button.addEventListener('click', () => gallery.step(offset));
      return button;
    };
    stage.append(
      arrow(MESSAGES.previousImage, PREVIOUS_ICON_PATHS, -1, 'previous'),
      arrow(MESSAGES.nextImage, NEXT_ICON_PATHS, 1, 'next'),
      position,
    );
  }
  gallery.root.append(stage);
  if (images.length > 1) gallery.root.append(element('div', { className: 'gallery-strip' }, thumbnails));
  gallery.show(0);
  return gallery;
}

function section(heading: string, children: Node[], className = ''): HTMLElement {
  return element('section', { className }, [element('h3', { textContent: heading }), ...children]);
}

// A long list would push the description far down, so only this many show until the rest are asked for.
const COLLAPSED_VARIATION_COUNT = 3;

/** Variation names and prices: the first few, with a button that shows or hides the rest. */
function buildVariations(variations: ItemJson['variations']): HTMLElement {
  const rows = variations.map((variation) =>
    element('li', {}, [
      element('span', { textContent: variation.name ?? MESSAGES.unnamedVariation }),
      element('span', { className: 'variation-price', textContent: MESSAGES.formatPrice(variation.price) }),
    ]),
  );
  const list = element('ul', { className: 'variations' }, rows);
  if (rows.length <= COLLAPSED_VARIATION_COUNT) return section(MESSAGES.variationsHeading, [list]);

  const hiddenRows = rows.slice(COLLAPSED_VARIATION_COUNT);
  const toggle = element('button', { type: 'button', className: 'variations-toggle' });
  const setExpanded = (expanded: boolean) => {
    hiddenRows.forEach((row) => (row.hidden = !expanded));
    toggle.textContent = expanded ? MESSAGES.showFewerVariations : MESSAGES.showAllVariations(rows.length);
    toggle.setAttribute('aria-expanded', String(expanded));
  };
  toggle.addEventListener('click', () => setExpanded(toggle.getAttribute('aria-expanded') !== 'true'));
  setExpanded(false);
  return section(MESSAGES.variationsHeading, [list, toggle]);
}

/** Item details beside the gallery, from the item JSON and what the extension already knows. */
function buildDetails(item: ItemJson, compatibleAvatars: readonly OwnedAvatar[] | null): HTMLElement {
  const title = element('h2', { id: PREVIEW_TITLE_ID, textContent: item.name });
  const shop = element('a', { className: 'shop', href: item.shop.url, textContent: item.shop.name });

  const statuses = [
    ...(item.is_sold_out ? [MESSAGES.soldOut] : []),
    ...(item.is_end_of_sale ? [MESSAGES.endOfSale] : []),
  ].map((label) => element('span', { className: 'status', textContent: label }));
  const priceLine = element('p', { className: 'price-line' }, [
    element('span', { className: 'price', textContent: item.price }),
    ...statuses,
    element('span', { className: 'wish-count', textContent: MESSAGES.wishCount(item.wish_lists_count) }),
  ]);

  const parts: Node[] = [title, shop, priceLine];

  if (compatibleAvatars && compatibleAvatars.length > 0) {
    parts.push(
      section(MESSAGES.compatibleAvatarsHeading, [
        element(
          'ul',
          { className: 'avatars' },
          compatibleAvatars.map((avatar) => element('li', { title: avatar.name, textContent: avatar.displayName })),
        ),
      ]),
    );
  }

  // A single unnamed variation is just the item itself; the price line already covers it.
  const hasVariations = item.variations.length > 1 || item.variations.some((variation) => variation.name);
  if (hasVariations) parts.push(buildVariations(item.variations));

  if (item.tags.length > 0) {
    // Collapsed at first: an item can carry dozens of tags, which would push the description far down.
    parts.push(
      element('details', { className: 'tags-section' }, [
        element('summary', { textContent: MESSAGES.tagsHeading }),
        element(
          'ul',
          { className: 'tags' },
          item.tags.map((tag) => element('li', {}, [element('a', { href: tag.url, textContent: tag.name })])),
        ),
      ]),
    );
  }

  if (item.description.trim() !== '') {
    parts.push(
      section(MESSAGES.descriptionHeading, [element('p', { className: 'description', textContent: item.description })]),
    );
  }

  return element('div', { className: 'details' }, parts);
}

export interface PreviewContent {
  root: HTMLElement;
  gallery: Gallery;
}

export function buildPreviewContent(
  item: ItemJson,
  compatibleAvatars: readonly OwnedAvatar[] | null,
  // Called with the picture's index when the main picture is clicked.
  onZoom: (index: number) => void,
): PreviewContent {
  const gallery = buildGallery(item, onZoom);
  // Above the content and pinned while it scrolls, so the item page is one click away from anywhere in it.
  const actions = element('div', { className: 'actions' }, [
    element('a', { className: 'open-item', href: item.url, textContent: MESSAGES.openItemPage }),
  ]);
  const content = element('div', { className: 'content' }, [gallery.root, buildDetails(item, compatibleAvatars)]);
  return {
    root: element('div', {}, [actions, content]),
    gallery,
  };
}
