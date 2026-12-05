import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { fakeBrowser } from 'wxt/testing/fake-browser';
import { parseCard } from '@/src/booth/card';
import { extractDescriptionNumbers } from '@/src/booth/itemPage';
import { sameOriginItemPageUrl } from '@/src/booth/urls';
import { createAvatarCompatibility, ITEM_PAGE_REQUEST_INTERVAL_MS } from '@/src/features/avatarCompatibility';
import {
  DESCRIPTION_CACHE_TTL_MS,
  getFreshNumbers,
  MAX_DESCRIPTION_CACHE_ENTRIES,
  putDescriptionNumbers,
} from '@/src/storage/descriptionCache';
import { avatarOrderItem, descriptionNumbersCacheItem, manualAvatarsItem } from '@/src/storage/items';

const PLUM_ID = 7770415;
const NOW = 1_000_000_000;

// Lets tests decide which cards are on screen; happy-dom never reports intersections.
class FakeIntersectionObserver {
  static instances: FakeIntersectionObserver[] = [];
  observed: Element[] = [];
  constructor(private readonly callback: IntersectionObserverCallback) {
    FakeIntersectionObserver.instances.push(this);
  }
  observe(target: Element) {
    this.observed.push(target);
  }
  disconnect() {}
  show(target: Element) {
    this.callback([{ target, isIntersecting: true } as IntersectionObserverEntry], this as never);
  }
}

function createCard(id: number) {
  const li = document.createElement('li');
  li.className = 'item-card';
  li.dataset.productId = String(id);
  li.innerHTML = '<div class="item-card__wrap"><div class="item-card__thumbnail"></div></div>';
  document.body.append(li);
  return parseCard(li)!;
}

function itemPage(description: string): Document {
  return new DOMParser().parseFromString(
    `<div class="js-market-item-detail-description"><p class="autolink">${description}</p></div>` +
      '<section class="related"><a href="https://booth.pm/ja/items/1111111">other</a></section>',
    'text/html',
  );
}

const flush = async () => {
  for (let i = 0; i < 5; i++) await new Promise((resolve) => setTimeout(resolve, 0));
};

beforeEach(() => {
  fakeBrowser.reset();
  FakeIntersectionObserver.instances = [];
  vi.stubGlobal('IntersectionObserver', FakeIntersectionObserver);
});
afterEach(() => {
  vi.unstubAllGlobals();
  document.body.innerHTML = '';
});

it('reads numbers from description text and links only', () => {
  const page = itemPage(
    `■Plum <a href="https://komado.booth.pm/items/${PLUM_ID}">link</a> ID: 2222222 ¥3000 2026`,
  );
  expect(extractDescriptionNumbers(page).sort()).toEqual([2222222, PLUM_ID]);
});

it('builds item page urls only for the same origin', () => {
  expect(sameOriginItemPageUrl(1, 'shop', { hostname: 'booth.pm', pathname: '/en/search/x' })).toBe(
    'https://booth.pm/en/items/1',
  );
  expect(sameOriginItemPageUrl(1, 'Shop', { hostname: 'shop.booth.pm', pathname: '/' })).toBe(
    'https://shop.booth.pm/items/1',
  );
  expect(sameOriginItemPageUrl(1, 'other', { hostname: 'shop.booth.pm', pathname: '/' })).toBeNull();
});

it('expires and bounds cached description numbers', () => {
  let cache = putDescriptionNumbers({}, 1, [PLUM_ID], NOW);
  expect(getFreshNumbers(cache, 1, NOW + DESCRIPTION_CACHE_TTL_MS - 1)).toEqual([PLUM_ID]);
  expect(getFreshNumbers(cache, 1, NOW + DESCRIPTION_CACHE_TTL_MS)).toBeNull();

  for (let id = 2; id <= MAX_DESCRIPTION_CACHE_ENTRIES + 1; id++) cache = putDescriptionNumbers(cache, id, [], NOW + id);
  expect(Object.keys(cache)).toHaveLength(MAX_DESCRIPTION_CACHE_ENTRIES);
  expect(getFreshNumbers(cache, 1, NOW + 1)).toBeNull();
});

it('fetches visible cards and badges those mentioning an owned avatar', async () => {
  await manualAvatarsItem.setValue([{ id: PLUM_ID, name: 'Plum' }]);
  const pages: Record<string, Document> = {
    'item/1': itemPage(`対応アバター: https://komado.booth.pm/items/${PLUM_ID}`),
    'item/2': itemPage('対応アバター: 1234567'),
  };
  const fetchDocument = vi.fn(async (url: string) => pages[url]!);
  const wait = vi.fn(async () => {});
  const compatibility = await createAvatarCompatibility({
    pageUrlFor: (card) => `item/${card.id}`,
    fetchDocument,
    wait,
    now: () => NOW,
  });
  const compatible = createCard(1);
  const other = createCard(2);
  const offscreen = createCard(3);
  [compatible, other, offscreen].forEach(compatibility.handleCard);

  const observer = FakeIntersectionObserver.instances[0]!;
  observer.show(compatible.frame);
  observer.show(other.frame);
  await flush();

  expect(fetchDocument.mock.calls.map(([url]) => url)).toEqual(['item/1', 'item/2']);
  expect(wait).toHaveBeenCalledWith(ITEM_PAGE_REQUEST_INTERVAL_MS);
  expect(compatible.thumbnail.querySelector('.bp-avatar-badge__label')?.textContent).toBe('✓ Plum');
  expect(other.thumbnail.querySelector('.bp-avatar-badge')).toBeNull();
  expect(getFreshNumbers(await descriptionNumbersCacheItem.getValue(), 1, NOW)).toEqual([PLUM_ID]);

  await manualAvatarsItem.setValue([]);
  await flush();
  expect(compatible.thumbnail.querySelector('.bp-avatar-badge')).toBeNull();
  compatibility.dispose();
});

it('makes no requests while no avatar is owned, and starts once one is added', async () => {
  const fetchDocument = vi.fn(async () => itemPage(String(PLUM_ID)));
  const compatibility = await createAvatarCompatibility({
    pageUrlFor: (card) => `item/${card.id}`,
    fetchDocument,
    wait: async () => {},
    now: () => NOW,
  });
  const card = createCard(1);
  compatibility.handleCard(card);
  FakeIntersectionObserver.instances[0]!.show(card.frame);
  await flush();
  expect(fetchDocument).not.toHaveBeenCalled();

  await manualAvatarsItem.setValue([{ id: PLUM_ID, name: 'Plum' }]);
  await flush();
  expect(fetchDocument).toHaveBeenCalledTimes(1);
  expect(card.thumbnail.querySelector('.bp-avatar-badge__label')?.textContent).toBe('✓ Plum');
  compatibility.dispose();
});

it('uses cached numbers without fetching again', async () => {
  await manualAvatarsItem.setValue([{ id: PLUM_ID, name: 'Plum' }]);
  await descriptionNumbersCacheItem.setValue(putDescriptionNumbers({}, 1, [PLUM_ID], NOW));
  const fetchDocument = vi.fn();
  const compatibility = await createAvatarCompatibility({
    pageUrlFor: (card) => `item/${card.id}`,
    fetchDocument,
    wait: async () => {},
    now: () => NOW,
  });
  const card = createCard(1);
  compatibility.handleCard(card);
  FakeIntersectionObserver.instances[0]!.show(card.frame);
  await flush();
  expect(fetchDocument).not.toHaveBeenCalled();
  expect(card.thumbnail.querySelector('.bp-avatar-badge')).not.toBeNull();
  compatibility.dispose();
});

it('lists every compatible avatar in priority order for the hover popup', async () => {
  const SHINANO_ID = 6106863;
  const UNRELATED_ID = 1234567;
  await manualAvatarsItem.setValue([
    { id: PLUM_ID, name: 'Plum' },
    { id: SHINANO_ID, name: 'オリジナル3Dモデル「しなの」' },
    { id: UNRELATED_ID, name: 'Other' },
  ]);
  await avatarOrderItem.setValue([SHINANO_ID, PLUM_ID]);
  await descriptionNumbersCacheItem.setValue(putDescriptionNumbers({}, 1, [PLUM_ID, SHINANO_ID], NOW));
  const compatibility = await createAvatarCompatibility({
    pageUrlFor: (card) => `item/${card.id}`,
    fetchDocument: vi.fn(),
    wait: async () => {},
    now: () => NOW,
  });
  const card = createCard(1);
  compatibility.handleCard(card);
  await flush();

  expect(card.thumbnail.querySelector('.bp-avatar-badge__label')?.textContent).toBe('✓ しなの 他1体');
  const listed = [...card.thumbnail.querySelectorAll<HTMLLIElement>('.bp-avatar-badge__list li')];
  expect(listed.map((item) => item.textContent)).toEqual(['しなの', 'Plum']);
  expect(listed[0]!.title).toBe('オリジナル3Dモデル「しなの」');
  compatibility.dispose();
});

it('answers which owned avatars an item supports, or null while its description is unknown', async () => {
  await manualAvatarsItem.setValue([{ id: PLUM_ID, name: 'Plum' }]);
  await descriptionNumbersCacheItem.setValue(putDescriptionNumbers({}, 1, [PLUM_ID], NOW));
  const compatibility = await createAvatarCompatibility({
    pageUrlFor: (card) => `item/${card.id}`,
    fetchDocument: vi.fn(),
    wait: async () => {},
    now: () => NOW,
  });

  expect(compatibility.compatibleAvatarsFor(1)?.map((avatar) => avatar.name)).toEqual(['Plum']);
  expect(compatibility.compatibleAvatarsFor(2)).toBeNull();
  compatibility.dispose();
});
