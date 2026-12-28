import { LIBRARY_URL } from '@/src/booth/urls';
import {
  forceEnglishItem,
  searchIn3dModelsItem,
  showFeaturedLinksItem,
  showRecentlyViewedItem,
  themeItem,
  type Settings,
  type Theme,
} from '@/src/storage/items';
import { countOwnedItems } from '@/src/storage/ownedItems';
import { updateSettings } from '@/src/storage/settings';
import { element } from '@/src/ui/dom';
import { MESSAGES } from '@/src/ui/messages';
import { checkbox, externalLink, optionButtons } from './controls';
import type { MenuState } from './menuState';

const THEMES: readonly Theme[] = ['light', 'dark', 'system'];

type ToggleableSetting = 'showOwnedBadge' | 'dimSeenItems' | 'glowSaleItems' | 'infiniteScroll';

function settingToggle(settings: Settings, key: ToggleableSetting, label: string): HTMLElement {
  return checkbox(label, settings[key], (checked) => void updateSettings(() => ({ [key]: checked })));
}

export function buildThemeControl(theme: Theme): HTMLElement {
  const control = element(
    'div',
    { className: 'segmented compact', title: MESSAGES.themeHeading },
    optionButtons(THEMES, theme, MESSAGES.themes, (option) => void themeItem.setValue(option)),
  );
  control.setAttribute('role', 'group');
  control.setAttribute('aria-label', MESSAGES.themeHeading);
  return control;
}

/** Sections of the tab about how BOOTH's own pages look and behave. */
export function buildBoothPageSections(state: MenuState): HTMLElement[] {
  const { settings, showFeaturedLinks, showRecentlyViewed, searchIn3dModels, forceEnglish } = state;
  return [
    element('section', {}, [
      element('h3', { textContent: MESSAGES.boothPageHeading }),
      checkbox(
        MESSAGES.showRecentlyViewed,
        showRecentlyViewed,
        (checked) => void showRecentlyViewedItem.setValue(checked),
      ),
      element('p', { className: 'hint', textContent: MESSAGES.recentlyViewedHint }),
      checkbox(MESSAGES.showFeaturedLinks, showFeaturedLinks, (checked) => void showFeaturedLinksItem.setValue(checked)),
      checkbox(MESSAGES.forceEnglish, forceEnglish, (checked) => void forceEnglishItem.setValue(checked)),
      element('p', { className: 'hint', textContent: MESSAGES.forceEnglishHint }),
    ]),
    element('section', {}, [
      element('h3', { textContent: MESSAGES.saleGlowHeading }),
      settingToggle(settings, 'glowSaleItems', MESSAGES.glowSaleItems),
    ]),
    element('section', {}, [
      element('h3', { textContent: MESSAGES.searchHeading }),
      checkbox(MESSAGES.searchIn3dModels, searchIn3dModels, (checked) => void searchIn3dModelsItem.setValue(checked)),
      settingToggle(settings, 'infiniteScroll', MESSAGES.infiniteScroll),
    ]),
  ];
}

export function buildBadgeSection({ settings, ownedItems, librarySyncedAt }: MenuState): HTMLElement {
  return element('section', {}, [
    element('h3', { textContent: MESSAGES.badgeSettingsHeading }),
    settingToggle(settings, 'showOwnedBadge', MESSAGES.showOwnedBadge),
    settingToggle(settings, 'dimSeenItems', MESSAGES.dimSeenItems),
    element('p', {
      className: 'hint',
      textContent: MESSAGES.ownedSummary(
        countOwnedItems(ownedItems),
        librarySyncedAt === null ? null : new Date(librarySyncedAt),
      ),
    }),
    externalLink({ className: 'link-button', href: LIBRARY_URL, textContent: MESSAGES.openLibraryToSync }),
  ]);
}
