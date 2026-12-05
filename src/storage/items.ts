import { storage } from 'wxt/utils/storage';

// Bump an item's version and add a migration whenever its shape changes.
const INITIAL_SCHEMA_VERSION = 1;

export type NgDisplayMode = 'hide' | 'dim' | 'collapse';

export interface Settings {
  ngDisplayMode: NgDisplayMode;
  showOwnedBadge: boolean;
  dimSeenItems: boolean;
  infiniteScroll: boolean;
}

export interface NgRules {
  shopSubdomains: string[];
  // Plain substrings, or regular expressions written as /pattern/flags.
  keywords: string[];
  tags: string[];
}

export const settingsItem = storage.defineItem<Settings>('sync:settings', {
  version: INITIAL_SCHEMA_VERSION,
  fallback: {
    ngDisplayMode: 'hide',
    showOwnedBadge: true,
    dimSeenItems: false,
    infiniteScroll: true,
  },
});

export const ngRulesItem = storage.defineItem<NgRules>('sync:ngRules', {
  version: INITIAL_SCHEMA_VERSION,
  fallback: { shopSubdomains: [], keywords: [], tags: [] },
});

// Avatar ids from the bundled/user avatar dictionary.
export const ownedAvatarsItem = storage.defineItem<string[]>('sync:ownedAvatars', {
  version: INITIAL_SCHEMA_VERSION,
  fallback: [],
});

// Kept in local storage: purchase history can exceed the sync quota.
export const ownedItemIdsItem = storage.defineItem<number[]>('local:ownedItemIds', {
  version: INITIAL_SCHEMA_VERSION,
  fallback: [],
});

// Shop subdomain -> display name, recorded when a shop is excluded so the menu can show names.
export const shopDisplayNamesItem = storage.defineItem<Record<string, string>>('local:shopDisplayNames', {
  version: INITIAL_SCHEMA_VERSION,
  fallback: {},
});

export const seenItemIdsItem = storage.defineItem<number[]>('local:seenItemIds', {
  version: INITIAL_SCHEMA_VERSION,
  fallback: [],
});
