import { afterEach, expect, it, vi } from 'vitest';
import { parseCard, type ItemCard } from '@/src/booth/card';
import { ItemNotFoundError, type ItemJson } from '@/src/booth/itemJson';
import { createQuickPreview, type QuickPreview } from '@/src/features/quickPreview';
import type { OwnedAvatar } from '@/src/storage/ownedAvatars';

const flush = async () => {
  for (let i = 0; i < 5; i++) await new Promise((resolve) => setTimeout(resolve, 0));
};

function createCard(id: number): ItemCard {
  const li = document.createElement('li');
  li.className = 'item-card';
  li.dataset.productId = String(id);
  li.innerHTML = '<div class="item-card__wrap"><a class="item-card__thumbnail" href="/items/1"></a></div>';
  document.body.append(li);
  return parseCard(li)!;
}

function item(overrides: Partial<ItemJson> = {}): ItemJson {
  return {
    id: 1,
    name: 'オリジナル3Dモデル「しなの」',
    description: '必ず下記の商品説明と利用規約をお読み下さい',
    price: '¥ 6,000',
    is_adult: false,
    is_sold_out: false,
    is_end_of_sale: false,
    published_at: '2024-09-20T01:42:03.000+09:00',
    wish_lists_count: 53845,
    url: 'https://booth.pm/ja/items/1',
    tags: [{ name: 'オリジナル', url: 'https://booth.pm/ja/items?tags%5B%5D=x' }],
    images: [1, 2, 3].map((index) => ({
      original: `https://img.test/original/${index}.png`,
      resized: `https://img.test/72/${index}.png`,
      caption: null,
    })),
    variations: [{ name: null, price: 6000, type: 'digital' }],
    shop: { name: 'Shop', subdomain: 'shop', url: 'https://shop.booth.pm/', thumbnail_url: '', verified: false },
    ...overrides,
  };
}

const plum: OwnedAvatar = { id: 7770415, name: 'Plum', displayName: 'プラム', isManual: true };

function dialogShadow(): ShadowRoot {
  return document.querySelector('booth-plus-quick-preview')!.shadowRoot!;
}

const isOpen = () => {
  const backdrop = document.querySelector('booth-plus-quick-preview')?.shadowRoot?.querySelector<HTMLElement>('.backdrop');
  return backdrop !== null && backdrop !== undefined && !backdrop.hidden;
};

const press = (key: string, target: EventTarget = document) =>
  target.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));

let preview: QuickPreview | null = null;

afterEach(() => {
  preview?.dispose();
  preview = null;
  document.body.innerHTML = '';
  document.documentElement.style.overflow = '';
});

it('opens from the thumbnail button with the item details and compatible avatars', async () => {
  const fetchItem = vi.fn(async () => item());
  preview = createQuickPreview({ fetchItem, compatibleAvatarsFor: () => [plum] });
  const card = createCard(1);
  preview.handleCard(card);

  const button = card.thumbnail.querySelector<HTMLButtonElement>('.bp-preview-button')!;
  const click = new MouseEvent('click', { bubbles: true, cancelable: true });
  button.dispatchEvent(click);
  // The thumbnail is a link to the item page; the button must not follow it.
  expect(click.defaultPrevented).toBe(true);
  expect(dialogShadow().querySelector('.message')!.textContent).toBe('読み込み中…');
  await flush();

  const shadow = dialogShadow();
  expect(fetchItem).toHaveBeenCalledWith(1);
  expect(shadow.querySelector('h2')!.textContent).toBe('オリジナル3Dモデル「しなの」');
  expect(shadow.querySelector('.price')!.textContent).toBe('¥ 6,000');
  expect(shadow.querySelector('.wish-count')!.textContent).toBe('スキ！ 53,845');
  expect([...shadow.querySelectorAll('.avatars li')].map((li) => li.textContent)).toEqual(['プラム']);
  expect(shadow.querySelector('.tags a')!.textContent).toBe('オリジナル');
  expect(shadow.querySelector<HTMLDetailsElement>('.tags-section')!.open).toBe(false);
  expect(shadow.querySelector<HTMLAnchorElement>('.actions > .open-item')!.href).toBe('https://booth.pm/ja/items/1');
  // One unnamed variation is the item itself, so no variation list.
  expect(shadow.querySelector('.variations')).toBeNull();
  expect(document.documentElement.style.overflow).toBe('hidden');
});

it('steps through the pictures with the arrows, the keyboard and the thumbnails', async () => {
  preview = createQuickPreview({ fetchItem: async () => item(), compatibleAvatarsFor: () => null });
  const card = createCard(1);
  preview.handleCard(card);
  card.thumbnail.querySelector<HTMLButtonElement>('.bp-preview-button')!.click();
  await flush();
  const shadow = dialogShadow();
  const mainSource = () => shadow.querySelector<HTMLImageElement>('.gallery-main')!.src;

  expect(mainSource()).toBe('https://img.test/original/1.png');
  shadow.querySelector<HTMLButtonElement>('.gallery-arrow.next')!.click();
  expect(mainSource()).toBe('https://img.test/original/2.png');
  press('ArrowLeft');
  press('ArrowLeft');
  // Wraps around from the first picture to the last.
  expect(mainSource()).toBe('https://img.test/original/3.png');
  shadow.querySelectorAll<HTMLButtonElement>('.gallery-thumbnail')[1]!.click();
  expect(mainSource()).toBe('https://img.test/original/2.png');
  expect(shadow.querySelector('.gallery-position')!.textContent).toBe('2 / 3');
});

it('lists named variations with their prices', async () => {
  const variations = [
    { name: '通常版', price: 6000, type: 'digital' },
    { name: 'セット', price: 8500, type: 'digital' },
  ];
  preview = createQuickPreview({ fetchItem: async () => item({ variations }), compatibleAvatarsFor: () => null });
  const card = createCard(1);
  preview.handleCard(card);
  card.thumbnail.querySelector<HTMLButtonElement>('.bp-preview-button')!.click();
  await flush();

  expect([...dialogShadow().querySelectorAll('.variations li')].map((li) => li.textContent)).toEqual([
    '通常版¥ 6,000',
    'セット¥ 8,500',
  ]);
});

it('shows the first three variations until the toggle shows them all', async () => {
  const variations = ['A', 'B', 'C', 'D', 'E'].map((name) => ({ name, price: 1000, type: 'digital' }));
  preview = createQuickPreview({ fetchItem: async () => item({ variations }), compatibleAvatarsFor: () => null });
  const card = createCard(1);
  preview.handleCard(card);
  card.thumbnail.querySelector<HTMLButtonElement>('.bp-preview-button')!.click();
  await flush();
  const shadow = dialogShadow();
  const shownNames = () =>
    [...shadow.querySelectorAll<HTMLElement>('.variations li')].filter((li) => !li.hidden).map((li) => li.firstChild!.textContent);
  const toggle = shadow.querySelector<HTMLButtonElement>('.variations-toggle')!;

  expect(shownNames()).toEqual(['A', 'B', 'C']);
  expect(toggle.textContent).toBe('すべて表示 (5 件)');
  toggle.click();
  expect(shownNames()).toEqual(['A', 'B', 'C', 'D', 'E']);
  expect(toggle.getAttribute('aria-expanded')).toBe('true');
  toggle.click();
  expect(shownNames()).toEqual(['A', 'B', 'C']);
});

it('shows the compatible avatars above the variations', async () => {
  const variations = [
    { name: '通常版', price: 6000, type: 'digital' },
    { name: 'セット', price: 8500, type: 'digital' },
  ];
  preview = createQuickPreview({ fetchItem: async () => item({ variations }), compatibleAvatarsFor: () => [plum] });
  const card = createCard(1);
  preview.handleCard(card);
  card.thumbnail.querySelector<HTMLButtonElement>('.bp-preview-button')!.click();
  await flush();

  const avatars = dialogShadow().querySelector('.avatars')!;
  const variationList = dialogShadow().querySelector('.variations')!;
  expect(avatars.compareDocumentPosition(variationList) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
});

it('closes with Escape and the backdrop, restoring scrolling, and reuses the fetched item', async () => {
  const fetchItem = vi.fn(async () => item());
  preview = createQuickPreview({ fetchItem, compatibleAvatarsFor: () => null });
  const card = createCard(1);
  preview.handleCard(card);
  const open = async () => {
    card.thumbnail.querySelector<HTMLButtonElement>('.bp-preview-button')!.click();
    await flush();
  };

  await open();
  press('Escape');
  expect(isOpen()).toBe(false);
  expect(document.documentElement.style.overflow).toBe('');

  await open();
  dialogShadow().querySelector<HTMLElement>('.backdrop')!.click();
  expect(isOpen()).toBe(false);

  await open();
  // A click inside the dialog bubbles to the backdrop but must not close it.
  dialogShadow().querySelector<HTMLElement>('h2')!.click();
  expect(isOpen()).toBe(true);
  expect(fetchItem).toHaveBeenCalledTimes(1);
});

it('opens with Space over a card, but not while typing', async () => {
  const fetchItem = vi.fn(async () => item());
  preview = createQuickPreview({ fetchItem, compatibleAvatarsFor: () => null });
  const card = createCard(1);
  preview.handleCard(card);
  const input = document.createElement('input');
  document.body.append(input);

  press(' ');
  expect(isOpen()).toBe(false);

  card.frame.dispatchEvent(new PointerEvent('pointerenter'));
  press(' ', input);
  expect(isOpen()).toBe(false);

  press(' ');
  await flush();
  expect(isOpen()).toBe(true);
  expect(fetchItem).toHaveBeenCalledWith(1);

  preview.dispose();
  preview = null;
  card.frame.dispatchEvent(new PointerEvent('pointerleave'));
});

it('shows why an item could not be loaded and tries again on the next open', async () => {
  const fetchItem = vi
    .fn<(id: number) => Promise<ItemJson>>()
    .mockRejectedValueOnce(new ItemNotFoundError('gone'))
    .mockRejectedValueOnce(new Error('HTTP 500'))
    .mockResolvedValueOnce(item());
  preview = createQuickPreview({ fetchItem, compatibleAvatarsFor: () => null });
  const card = createCard(1);
  preview.handleCard(card);
  const open = async () => {
    card.thumbnail.querySelector<HTMLButtonElement>('.bp-preview-button')!.click();
    await flush();
  };

  await open();
  expect(dialogShadow().querySelector('.message')!.textContent).toBe('商品が見つかりませんでした');
  await open();
  expect(dialogShadow().querySelector('.message')!.textContent).toContain('取得できませんでした');
  await open();
  expect(dialogShadow().querySelector('h2')).not.toBeNull();
  expect(fetchItem).toHaveBeenCalledTimes(3);
});

it('drops a slow response for a card that is no longer being previewed', async () => {
  let resolveFirst: (value: ItemJson) => void = () => {};
  const fetchItem = vi.fn((id: number) =>
    id === 1
      ? new Promise<ItemJson>((resolve) => {
          resolveFirst = resolve;
        })
      : Promise.resolve(item({ id: 2, name: 'Second' })),
  );
  preview = createQuickPreview({ fetchItem, compatibleAvatarsFor: () => null });
  const first = createCard(1);
  const second = createCard(2);
  preview.handleCard(first);
  preview.handleCard(second);

  first.thumbnail.querySelector<HTMLButtonElement>('.bp-preview-button')!.click();
  second.thumbnail.querySelector<HTMLButtonElement>('.bp-preview-button')!.click();
  await flush();
  resolveFirst(item({ name: 'First' }));
  await flush();

  expect(dialogShadow().querySelector('h2')!.textContent).toBe('Second');
});

function fakeSidePanel(shown: boolean) {
  const body = document.createElement('div');
  document.body.append(body);
  return { body, isShown: () => shown, dispose: () => body.remove() };
}

it('shows the preview in the side panel while it is shown, leaving the page scrollable', async () => {
  const sidePanel = fakeSidePanel(true);
  preview = createQuickPreview({ fetchItem: async () => item(), compatibleAvatarsFor: () => null, sidePanel });
  const card = createCard(1);
  preview.handleCard(card);
  card.thumbnail.querySelector<HTMLButtonElement>('.bp-preview-button')!.click();
  await flush();

  expect(sidePanel.body.querySelector('h2')!.textContent).toBe('オリジナル3Dモデル「しなの」');
  expect(document.querySelector('booth-plus-quick-preview')).toBeNull();
  expect(document.documentElement.style.overflow).toBe('');
  press('ArrowRight');
  expect(sidePanel.body.querySelector<HTMLImageElement>('.gallery-main')!.src).toBe('https://img.test/original/2.png');
});

it('falls back to the dialog while the side panel is hidden', async () => {
  const sidePanel = fakeSidePanel(false);
  preview = createQuickPreview({ fetchItem: async () => item(), compatibleAvatarsFor: () => null, sidePanel });
  const card = createCard(1);
  preview.handleCard(card);
  card.thumbnail.querySelector<HTMLButtonElement>('.bp-preview-button')!.click();
  await flush();

  expect(isOpen()).toBe(true);
  expect(sidePanel.body.childElementCount).toBe(0);
});

function viewerShadow(): ShadowRoot {
  return document.querySelector('booth-plus-image-viewer')!.shadowRoot!;
}

const isViewerOpen = () => !viewerShadow().querySelector<HTMLElement>('.backdrop')!.hidden;

it('enlarges the picture on click, steps through the pictures and leaves the preview on the last one shown', async () => {
  preview = createQuickPreview({ fetchItem: async () => item(), compatibleAvatarsFor: () => null });
  const card = createCard(1);
  preview.handleCard(card);
  card.thumbnail.querySelector<HTMLButtonElement>('.bp-preview-button')!.click();
  await flush();
  const shadow = dialogShadow();
  shadow.querySelector<HTMLButtonElement>('.gallery-arrow.next')!.click();

  shadow.querySelector<HTMLButtonElement>('.gallery-zoom')!.click();
  const viewerImage = () => viewerShadow().querySelector<HTMLImageElement>('.image')!.src;
  expect(isViewerOpen()).toBe(true);
  expect(viewerImage()).toBe('https://img.test/original/2.png');

  press('ArrowRight');
  expect(viewerImage()).toBe('https://img.test/original/3.png');
  // Escape closes only the viewer, not the preview dialog behind it.
  press('Escape');
  expect(isViewerOpen()).toBe(false);
  expect(isOpen()).toBe(true);
  expect(document.documentElement.style.overflow).toBe('hidden');
  expect(shadow.querySelector<HTMLImageElement>('.gallery-main')!.src).toBe('https://img.test/original/3.png');
});

it('closes the enlarged picture with a click beside it, but not on the picture', async () => {
  const sidePanel = fakeSidePanel(true);
  preview = createQuickPreview({ fetchItem: async () => item(), compatibleAvatarsFor: () => null, sidePanel });
  const card = createCard(1);
  preview.handleCard(card);
  card.thumbnail.querySelector<HTMLButtonElement>('.bp-preview-button')!.click();
  await flush();
  sidePanel.body.querySelector<HTMLButtonElement>('.gallery-zoom')!.click();
  expect(document.documentElement.style.overflow).toBe('hidden');

  viewerShadow().querySelector<HTMLElement>('.image')!.click();
  expect(isViewerOpen()).toBe(true);
  viewerShadow().querySelector<HTMLElement>('.backdrop')!.click();
  expect(isViewerOpen()).toBe(false);
  expect(document.documentElement.style.overflow).toBe('');
});
