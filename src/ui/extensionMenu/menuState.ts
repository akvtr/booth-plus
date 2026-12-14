import {
  forceEnglishItem,
  librarySyncedAtItem,
  ngRulesItem,
  ownedItemsItem,
  searchIn3dModelsItem,
  settingsItem,
  shopDisplayNamesItem,
  showFeaturedLinksItem,
  showRecentlyViewedItem,
  themeItem,
  type NgRules,
  type OwnedItems,
  type Settings,
  type Theme,
} from '@/src/storage/items';
import { loadOwnedAvatars, type OwnedAvatar } from '@/src/storage/ownedAvatars';

/** Everything stored that the menu shows. */
export interface MenuState {
  settings: Settings;
  rules: NgRules;
  shopNames: Record<string, string>;
  ownedItems: OwnedItems;
  librarySyncedAt: number | null;
  avatars: OwnedAvatar[];
  theme: Theme;
  showFeaturedLinks: boolean;
  showRecentlyViewed: boolean;
  searchIn3dModels: boolean;
  forceEnglish: boolean;
}

export async function loadMenuState(): Promise<MenuState> {
  const [
    settings,
    rules,
    shopNames,
    ownedItems,
    librarySyncedAt,
    avatars,
    theme,
    showFeaturedLinks,
    showRecentlyViewed,
    searchIn3dModels,
    forceEnglish,
  ] = await Promise.all([
    settingsItem.getValue(),
    ngRulesItem.getValue(),
    shopDisplayNamesItem.getValue(),
    ownedItemsItem.getValue(),
    librarySyncedAtItem.getValue(),
    loadOwnedAvatars(),
    themeItem.getValue(),
    showFeaturedLinksItem.getValue(),
    showRecentlyViewedItem.getValue(),
    searchIn3dModelsItem.getValue(),
    forceEnglishItem.getValue(),
  ]);
  return {
    settings,
    rules,
    shopNames,
    ownedItems,
    librarySyncedAt,
    avatars,
    theme,
    showFeaturedLinks,
    showRecentlyViewed,
    searchIn3dModels,
    forceEnglish,
  };
}
