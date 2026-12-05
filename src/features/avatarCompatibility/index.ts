import type { ItemCard } from '@/src/booth/card';
import { AVATAR_CATEGORY_ID } from '@/src/booth/itemJson';
import { extractDescriptionNumbers } from '@/src/booth/itemPage';
import { getFreshNumbers, putDescriptionNumbers } from '@/src/storage/descriptionCache';
import {
  avatarDisplayNamesItem,
  avatarOrderItem,
  descriptionNumbersCacheItem,
  detectedAvatarsItem,
  manualAvatarsItem,
} from '@/src/storage/items';
import { loadOwnedAvatars, type OwnedAvatar } from '@/src/storage/ownedAvatars';
import { MESSAGES } from '@/src/ui/messages';
import './avatarCompatibility.css';

const BADGE_CLASS = 'bp-avatar-badge';
const BADGE_LABEL_CLASS = 'bp-avatar-badge__label';
const BADGE_LIST_CLASS = 'bp-avatar-badge__list';
// Waited after each response, one request at a time, at the same pace as the order-history fetch
// so the load on BOOTH stays low while a results page fills in quickly.
export const ITEM_PAGE_REQUEST_INTERVAL_MS = 150;

export interface AvatarCompatibilityOptions {
  // URL of the card's item page that this page may fetch, or null to leave the card unchecked.
  pageUrlFor: (card: ItemCard) => string | null;
  fetchDocument: (url: string) => Promise<Document>;
  wait: (milliseconds: number) => Promise<void>;
  now?: () => number;
}

export interface AvatarCompatibility {
  handleCard(card: ItemCard): void;
  // Owned avatars the item supports in priority order, or null while its description is unknown.
  compatibleAvatarsFor(itemId: number): OwnedAvatar[] | null;
  dispose(): void;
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

  function compatibleAvatarsFor(itemId: number): OwnedAvatar[] | null {
    const numbers = getFreshNumbers(cache, itemId, now());
    if (!numbers) return null;
    const mentioned = new Set(numbers);
    // An avatar's own page links to its sibling avatars; that is not compatibility.
    return avatars.filter((avatar) => avatar.id !== itemId && mentioned.has(avatar.id));
  }

  function apply(card: ItemCard): void {
    card.thumbnail.querySelector(`:scope > .${BADGE_CLASS}`)?.remove();
    const matches = compatibleAvatarsFor(card.id) ?? [];
    if (matches.length === 0) return;
    const label = document.createElement('span');
    label.className = BADGE_LABEL_CLASS;
    label.textContent = MESSAGES.avatarCompatibleBadge(matches.map((avatar) => avatar.displayName));
    // Shown on hover: the label names only the first avatar and may be cut off.
    const list = document.createElement('ul');
    list.className = BADGE_LIST_CLASS;
    list.setAttribute('aria-label', MESSAGES.avatarCompatibleListLabel);
    list.append(
      ...matches.map((avatar) => {
        const item = document.createElement('li');
        item.textContent = avatar.displayName;
        item.title = avatar.name;
        return item;
      }),
    );
    const badge = document.createElement('span');
    badge.className = BADGE_CLASS;
    badge.append(label, list);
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
    detectedAvatarsItem.watch(() => void reloadAvatars()),
    manualAvatarsItem.watch(() => void reloadAvatars()),
    avatarDisplayNamesItem.watch(() => void reloadAvatars()),
    avatarOrderItem.watch(() => void reloadAvatars()),
  ];

  return {
    handleCard(card) {
      cards.push(card);
      cardsByFrame.set(card.frame, card);
      apply(card);
      intersectionObserver.observe(card.frame);
    },
    compatibleAvatarsFor,
    dispose() {
      disposed = true;
      intersectionObserver.disconnect();
      unwatchers.forEach((unwatch) => unwatch());
    },
  };
}
