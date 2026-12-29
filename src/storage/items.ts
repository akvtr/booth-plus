import { storage } from 'wxt/utils/storage';

// Bump an item's version and add a migration whenever its shape changes.
const INITIAL_SCHEMA_VERSION = 1;

export type NgDisplayMode = 'hide' | 'dim' | 'collapse';

export interface Settings {
  ngDisplayMode: NgDisplayMode;
  showOwnedBadge: boolean;
  dimSeenItems: boolean;
  infiniteScroll: boolean;
  showSaleLabels: boolean;
  // Hides items in the main search results with wishCountThreshold wishes or fewer.
  hideLowWishItems: boolean;
  wishCountThreshold: number;
  // Set the first time the user turns hideLowWishItems on, so infinite scroll is suggested at most once.
  infiniteScrollSuggested: boolean;
}

export interface NgRules {
  shopSubdomains: string[];
  // Plain substrings, or regular expressions written as /pattern/flags.
  keywords: string[];
  tags: string[];
}

const SALE_GLOW_SCHEMA_VERSION = 2;
const WISH_COUNT_SCHEMA_VERSION = 3;
const SALE_LABEL_SCHEMA_VERSION = 4;

const WISH_COUNT_DEFAULTS = { hideLowWishItems: false, wishCountThreshold: 0, infiniteScrollSuggested: false };
type SettingsBeforeSaleLabel = Omit<Settings, 'showSaleLabels'> & { glowSaleItems: boolean };
type SettingsBeforeWishCount = Omit<SettingsBeforeSaleLabel, keyof typeof WISH_COUNT_DEFAULTS>;

export const settingsItem = storage.defineItem<Settings>('sync:settings', {
  version: SALE_LABEL_SCHEMA_VERSION,
  fallback: {
    ngDisplayMode: 'hide',
    showOwnedBadge: true,
    dimSeenItems: false,
    infiniteScroll: true,
    showSaleLabels: true,
    ...WISH_COUNT_DEFAULTS,
  },
  migrations: {
    // Settings saved before the sale glow existed lack its flag; turn it on as a fresh install does.
    [SALE_GLOW_SCHEMA_VERSION]: (
      settings: Omit<SettingsBeforeWishCount, 'glowSaleItems'>,
    ): SettingsBeforeWishCount => ({
      ...settings,
      glowSaleItems: true,
    }),
    [WISH_COUNT_SCHEMA_VERSION]: (settings: SettingsBeforeWishCount): SettingsBeforeSaleLabel => ({
      ...settings,
      ...WISH_COUNT_DEFAULTS,
    }),
    // The label beside the price replaced the glow; keep the user's choice.
    [SALE_LABEL_SCHEMA_VERSION]: ({ glowSaleItems, ...settings }: SettingsBeforeSaleLabel): Settings => ({
      ...settings,
      showSaleLabels: glowSaleItems,
    }),
  },
});

// 'system' follows the OS color scheme.
export type Theme = 'light' | 'dark' | 'system';

// Kept apart from settings so the early page-load script reads one small value.
export const themeItem = storage.defineItem<Theme>('sync:theme', {
  version: INITIAL_SCHEMA_VERSION,
  fallback: 'system',
});

// Whether BOOTH's own "注目のリンク" section on the top page stays visible. Hidden by default.
export const showFeaturedLinksItem = storage.defineItem<boolean>('sync:showFeaturedLinks', {
  version: INITIAL_SCHEMA_VERSION,
  fallback: false,
});

// Whether BOOTH's own "最近見た商品" section stays visible. Hidden by default; the header's
// history button replaces it.
export const showRecentlyViewedItem = storage.defineItem<boolean>('sync:showRecentlyViewed', {
  version: INITIAL_SCHEMA_VERSION,
  fallback: false,
});

// Whether the header search box offers a category picker, which starts on the 3D model category. On by default.
export const searchIn3dModelsItem = storage.defineItem<boolean>('sync:searchIn3dModels', {
  version: INITIAL_SCHEMA_VERSION,
  fallback: true,
});

// Whether English BOOTH pages get their leftover Japanese translated and Booth Plus's own text in English.
// On by default: it changes nothing on pages shown in other languages.
export const forceEnglishItem = storage.defineItem<boolean>('sync:forceEnglish', {
  version: INITIAL_SCHEMA_VERSION,
  fallback: true,
});

// Pixel widths of the wide layout's resizable columns on search and item-list pages.
export interface WideLayoutWidths {
  sidebar: number;
  previewPanel: number;
}

// Kept per machine: the widths that suit one screen do not suit another.
export const wideLayoutWidthsItem = storage.defineItem<WideLayoutWidths>('local:wideLayoutWidths', {
  version: INITIAL_SCHEMA_VERSION,
  // BOOTH's own sidebar width, and a panel that leaves four or more columns at 1600px.
  fallback: { sidebar: 176, previewPanel: 400 },
});

export const ngRulesItem = storage.defineItem<NgRules>('sync:ngRules', {
  version: INITIAL_SCHEMA_VERSION,
  fallback: { shopSubdomains: [], keywords: [], tags: [] },
});

// How an item came into the library: its section decides the badge label.
export type OwnedKind = 'bought' | 'gift' | 'free';
export type OwnedItems = Record<OwnedKind, number[]>;

const OWNED_ITEMS_KIND_SCHEMA_VERSION = 2;

// Kept in local storage: purchase history can exceed the sync quota.
export const ownedItemsItem = storage.defineItem<OwnedItems>('local:ownedItemIds', {
  version: OWNED_ITEMS_KIND_SCHEMA_VERSION,
  fallback: { bought: [], gift: [], free: [] },
  migrations: {
    // v1 stored one id list without its source; treat it as bought until the next sync sorts it out.
    [OWNED_ITEMS_KIND_SCHEMA_VERSION]: (ids: number[]): OwnedItems => ({ bought: ids, gift: [], free: [] }),
  },
});

export interface AvatarSummary {
  id: number;
  name: string;
}

// Owned avatars found by the last full library sync; replaced on every sync like the owned items.
export const detectedAvatarsItem = storage.defineItem<AvatarSummary[]>('local:detectedAvatars', {
  version: INITIAL_SCHEMA_VERSION,
  fallback: [],
});

// Avatars the user added from the menu, e.g. ones bought outside BOOTH's library or sold in another category.
export const manualAvatarsItem = storage.defineItem<AvatarSummary[]>('sync:manualAvatars', {
  version: INITIAL_SCHEMA_VERSION,
  fallback: [],
});

// Avatar id -> name the user chose in the menu, overriding the one shortened from the item title.
export const avatarDisplayNamesItem = storage.defineItem<Record<string, string>>('sync:avatarDisplayNames', {
  version: INITIAL_SCHEMA_VERSION,
  fallback: {},
});

// Avatar ids in the order the user arranged in the menu; earlier avatars are named first in badges.
export const avatarOrderItem = storage.defineItem<number[]>('sync:avatarOrder', {
  version: INITIAL_SCHEMA_VERSION,
  fallback: [],
});

// Epoch milliseconds of the last completed full library sync.
export const librarySyncedAtItem = storage.defineItem<number | null>('local:librarySyncedAt', {
  version: INITIAL_SCHEMA_VERSION,
  fallback: null,
});

export interface PurchaseRecord {
  // Amount the buyer paid for the order, in yen.
  amount: number;
  // "YYYY-MM" of the order date, as BOOTH shows it (Japan time).
  month: string;
  // What the order history shows as bought. Missing when it could not be read, or saved before v2.
  itemSummary?: string;
  // "YYYY-MM-DD HH:mm:ss" as BOOTH shows it (Japan time), so it sorts as text. Missing when saved before v2.
  orderedAt?: string;
}

const PURCHASE_DETAILS_SCHEMA_VERSION = 2;

// Order id -> paid amount and what was bought, from the last purchase total. Paid amounts never change, so a later
// total only fetches orders that are new since then.
export const purchaseRecordsItem = storage.defineItem<Record<string, PurchaseRecord>>('local:purchaseRecords', {
  version: PURCHASE_DETAILS_SCHEMA_VERSION,
  fallback: {},
  migrations: {
    // v1 lacks the optional details; the next purchase total fills them in.
    [PURCHASE_DETAILS_SCHEMA_VERSION]: (records: Record<string, PurchaseRecord>) => records,
  },
});

// Epoch milliseconds of the last completed purchase total.
export const purchasesTotaledAtItem = storage.defineItem<number | null>('local:purchasesTotaledAt', {
  version: INITIAL_SCHEMA_VERSION,
  fallback: null,
});

// Shop subdomain -> display name, recorded when a shop is excluded so the menu can show names.
export const shopDisplayNamesItem = storage.defineItem<Record<string, string>>('local:shopDisplayNames', {
  version: INITIAL_SCHEMA_VERSION,
  fallback: {},
});

export interface DescriptionNumbersEntry {
  numbers: number[];
  // Epoch milliseconds; descriptions change rarely, so entries are reused until they expire.
  fetchedAt: number;
}

// Item id -> numbers found in its description. Only these numbers are kept, never the page itself.
export const descriptionNumbersCacheItem = storage.defineItem<Record<string, DescriptionNumbersEntry>>(
  'local:descriptionNumbersCache',
  { version: INITIAL_SCHEMA_VERSION, fallback: {} },
);

export interface DarkStylesheetCache {
  // Generated stylesheets from another version of the generator are ignored.
  generatorVersion: number;
  // Stylesheet URL -> its dark color overrides. BOOTH's stylesheet URLs carry a content hash.
  sheets: Record<string, { css: string; savedAt: number }>;
}

// Kept so a dark page paints dark from the start instead of after converting BOOTH's stylesheets.
export const darkStylesheetCacheItem = storage.defineItem<DarkStylesheetCache>('local:darkStylesheetCache', {
  version: INITIAL_SCHEMA_VERSION,
  fallback: { generatorVersion: 0, sheets: {} },
});

export const seenItemIdsItem = storage.defineItem<number[]>('local:seenItemIds', {
  version: INITIAL_SCHEMA_VERSION,
  fallback: [],
});
