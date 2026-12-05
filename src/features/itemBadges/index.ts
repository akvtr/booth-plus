import type { ItemCard } from '@/src/booth/card';
import { ownedItemsItem, seenItemIdsItem, settingsItem, type Settings } from '@/src/storage/items';
import { indexOwnedItems } from '@/src/storage/ownedItems';
import { MESSAGES } from '@/src/ui/messages';
import './itemBadges.css';

const OWNED_BADGE_CLASS = 'bp-owned-badge';
const SEEN_CLASS = 'bp-seen';

export interface ItemBadges {
  handleCard(card: ItemCard): void;
  dispose(): void;
}

/** Marks cards of owned items with a badge and optionally dims thumbnails of already-viewed items. */
export async function createItemBadges(): Promise<ItemBadges> {
  let owned = indexOwnedItems(await ownedItemsItem.getValue());
  let seen = new Set(await seenItemIdsItem.getValue());
  let settings: Settings = await settingsItem.getValue();
  let cards: ItemCard[] = [];

  function apply(card: ItemCard): void {
    const ownedKind = owned.get(card.id);
    const isOwned = ownedKind !== undefined;
    card.thumbnail.querySelector(`:scope > .${OWNED_BADGE_CLASS}`)?.remove();
    if (isOwned && settings.showOwnedBadge) {
      const badge = document.createElement('span');
      badge.className = OWNED_BADGE_CLASS;
      badge.dataset.bpOwnedKind = ownedKind;
      badge.textContent = MESSAGES.ownedBadges[ownedKind];
      card.thumbnail.classList.add('bp-badge-anchor');
      card.thumbnail.append(badge);
    }
    // Owned items already carry a badge; dimming them too would only add noise.
    card.thumbnail.classList.toggle(SEEN_CLASS, settings.dimSeenItems && !isOwned && seen.has(card.id));
  }

  function applyAll(): void {
    cards = cards.filter((card) => card.element.isConnected);
    cards.forEach(apply);
  }

  const unwatchers = [
    ownedItemsItem.watch((next) => {
      owned = indexOwnedItems(next);
      applyAll();
    }),
    seenItemIdsItem.watch((ids) => {
      seen = new Set(ids);
      applyAll();
    }),
    settingsItem.watch((next) => {
      settings = next;
      applyAll();
    }),
  ];

  return {
    handleCard(card) {
      cards.push(card);
      apply(card);
    },
    dispose() {
      unwatchers.forEach((unwatch) => unwatch());
    },
  };
}
