import type { ItemCard } from '@/src/booth/card';
import { AVATAR_CATEGORY_ID } from '@/src/booth/itemJson';
import { extractDescriptionNumbers } from '@/src/booth/itemPage';
import { getFreshNumbers, putDescriptionNumbers } from '@/src/storage/descriptionCache';
import {
  avatarCheckResultsItem,
  descriptionNumbersCacheItem,
  manualAvatarsItem,
  ownedItemsItem,
  type AvatarSummary,
} from '@/src/storage/items';
import { listDetectedAvatars, mergeOwnedAvatars } from '@/src/storage/ownedAvatars';
import { MESSAGES } from '@/src/ui/messages';
import './avatarCompatibility.css';

const BADGE_CLASS = 'bp-avatar-badge';
// Item pages are large; fetching one at a time with a pause keeps the load on BOOTH low.
export const ITEM_PAGE_REQUEST_INTERVAL_MS = 500;

export interface AvatarCompatibilityOptions {
  // URL of the card's item page that this page may fetch, or null to leave the card unchecked.
  pageUrlFor: (card: ItemCard) => string | null;
  fetchDocument: (url: string) => Promise<Document>;
  wait: (milliseconds: number) => Promise<void>;
  now?: () => number;
}

export interface AvatarCompatibility {
  handleCard(card: ItemCard): void;
  dispose(): void;
}

async function loadOwnedAvatars(): Promise<AvatarSummary[]> {
  const [owned, checkResults, manual] = await Promise.all([
    ownedItemsItem.getValue(),
    avatarCheckResultsItem.getValue(),
    manualAvatarsItem.getValue(),
  ]);
  return mergeOwnedAvatars(listDetectedAvatars(owned, checkResults), manual);
}

/**
 * Badges cards whose item description mentions the item id of an owned avatar.
 * Item pages are fetched only for cards that scroll into view, and only while the user owns an avatar.
 */
export async function createAvatarCompatibility(options: AvatarCompatibilityOptions): Promise<AvatarCompatibility> {
  const now = options.now ?? Date.now;
  let avatars = await loadOwnedAvatars();
  let cache = await descriptionNumbersCacheItem.getValue();
  let cards: ItemCard[] = [];
  // Keyed by frame: some card roots are display:contents and never report intersection.
  const cardsByFrame = new WeakMap<Element, ItemCard>();
  const visible = new Set<Element>();
  const queue: ItemCard[] = [];
  const queued = new WeakSet<Element>();
  let processing = false;
  let disposed = false;

  function apply(card: ItemCard): void {
    card.thumbnail.querySelector(`:scope > .${BADGE_CLASS}`)?.remove();
    const numbers = getFreshNumbers(cache, card.id, now());
    if (!numbers) return;
    const mentioned = new Set(numbers);
    // An avatar's own page links to its sibling avatars; that is not compatibility.
    const matches = avatars.filter((avatar) => avatar.id !== card.id && mentioned.has(avatar.id));
    if (matches.length === 0) return;
    const badge = document.createElement('span');
    badge.className = BADGE_CLASS;
    badge.textContent = MESSAGES.avatarCompatibleBadge(matches.map((avatar) => avatar.name));
    card.thumbnail.classList.add('bp-badge-anchor');
    card.thumbnail.append(badge);
  }

  function needsFetch(card: ItemCard): boolean {
    return (
      avatars.length > 0 &&
      card.categoryId !== AVATAR_CATEGORY_ID &&
      getFreshNumbers(cache, card.id, now()) === null
    );
  }

  async function fetchNumbers(card: ItemCard): Promise<void> {
    const url = options.pageUrlFor(card);
    if (url === null) return;
    try {
      const numbers = extractDescriptionNumbers(await options.fetchDocument(url));
      // Re-read before writing so entries saved by other tabs are kept.
      cache = putDescriptionNumbers(await descriptionNumbersCacheItem.getValue(), card.id, numbers, now());
      await descriptionNumbersCacheItem.setValue(cache);
    } catch {
      // Left unchecked; the card is tried again on a later page view.
    }
    cards.filter((other) => other.id === card.id).forEach(apply);
  }

  async function processQueue(): Promise<void> {
    if (processing) return;
    processing = true;
    try {
      let fetchedBefore = false;
      while (queue.length > 0 && !disposed) {
        const card = queue.shift()!;
        queued.delete(card.element);
        // Cards scrolled past before their turn are skipped; they are queued again when they reappear.
        if (!card.element.isConnected || !visible.has(card.frame) || !needsFetch(card)) {
          apply(card);
          continue;
        }
        if (fetchedBefore) await options.wait(ITEM_PAGE_REQUEST_INTERVAL_MS);
        fetchedBefore = true;
        await fetchNumbers(card);
      }
    } finally {
      processing = false;
    }
  }

  function enqueue(card: ItemCard): void {
    if (!needsFetch(card) || queued.has(card.element)) return;
    queued.add(card.element);
    queue.push(card);
    void processQueue();
  }

  const intersectionObserver = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      const card = cardsByFrame.get(entry.target);
      if (!card) continue;
      if (entry.isIntersecting) {
        visible.add(entry.target);
        enqueue(card);
      } else {
        visible.delete(entry.target);
      }
    }
  });

  function applyAll(): void {
    cards = cards.filter((card) => card.element.isConnected);
    cards.forEach(apply);
    // Cards seen while no avatar was owned were never fetched; queue the visible ones now.
    cards.filter((card) => visible.has(card.frame)).forEach(enqueue);
  }

  const reloadAvatars = async () => {
    avatars = await loadOwnedAvatars();
    applyAll();
  };
  const unwatchers = [
    ownedItemsItem.watch(() => void reloadAvatars()),
    avatarCheckResultsItem.watch(() => void reloadAvatars()),
    manualAvatarsItem.watch(() => void reloadAvatars()),
  ];

  return {
    handleCard(card) {
      cards.push(card);
      cardsByFrame.set(card.frame, card);
      apply(card);
      intersectionObserver.observe(card.frame);
    },
    dispose() {
      disposed = true;
      intersectionObserver.disconnect();
      unwatchers.forEach((unwatch) => unwatch());
    },
  };
}
