import type { BrokenPart } from '@/src/booth/pageHealth';
import { HEADER } from '@/src/booth/selectors';
import {
  avatarDisplayNamesItem,
  avatarOrderItem,
  detectedAvatarsItem,
  forceEnglishItem,
  manualAvatarsItem,
  ngRulesItem,
  searchIn3dModelsItem,
  settingsItem,
  showFeaturedLinksItem,
  showRecentlyViewedItem,
  themeItem,
} from '@/src/storage/items';
import { createBrandMark } from '@/src/ui/brandMark';
import { createShadowHost, element, keepPlaced } from '@/src/ui/dom';
import { MESSAGES } from '@/src/ui/messages';
import { createAvatarSection } from './avatarSection';
import { buildDisplayModeSection, buildExcludedShopSection, createKeywordSection } from './exclusionSections';
import styles from './extensionMenu.css?inline';
import { loadMenuState } from './menuState';
import { buildBadgeSection, buildBoothPageSections, buildThemeControl } from './settingSections';
import { createWishCountSection } from './wishCountSection';

const HOST_TAG = 'booth-plus-menu';
const FLOATING_CLASS = 'bp-floating';
const MENU_TABS = ['boothPage', 'badges', 'avatars', 'exclusion'] as const;
type MenuTab = (typeof MENU_TABS)[number];

export interface ExtensionMenuOptions {
  countExcluded: () => number;
  // Calls back when the count may have changed without a setting changing, e.g. once wish counts have loaded.
  onExcludedChange?: (listener: () => void) => () => void;
  // Parts of this page that BOOTH changed, shown above the tabs so they are seen whichever tab is open.
  brokenParts?: readonly BrokenPart[];
}

/**
 * Mounts the extension's own menu next to BOOTH's header search box, or as a floating
 * button in the bottom-left corner where the search box is not shown (mobile layout, other pages).
 * Returns a function that removes it.
 */
export function mountExtensionMenu(options: ExtensionMenuOptions): () => void {
  const { host, shadow } = createShadowHost(HOST_TAG, styles);

  const toggle = element('button', { type: 'button', className: 'toggle', title: MESSAGES.extensionMenuLabel }, [
    createBrandMark(),
  ]);
  toggle.setAttribute('aria-label', MESSAGES.extensionMenuLabel);
  toggle.setAttribute('aria-haspopup', 'dialog');
  toggle.setAttribute('aria-expanded', 'false');
  const panel = element('div', { className: 'panel', hidden: true });
  panel.setAttribute('role', 'dialog');
  panel.setAttribute('aria-label', MESSAGES.extensionMenuLabel);
  shadow.append(toggle, panel);

  // Built once and only refilled by render, so the body keeps its scroll position across re-renders.
  const header = element('div', { className: 'panel-header' });
  const tabList = element('div', { className: 'tabs' });
  tabList.setAttribute('role', 'tablist');
  const body = element('div', { className: 'panel-body' });
  panel.append(header);
  const brokenParts = options.brokenParts ?? [];
  if (brokenParts.length > 0) {
    const notice = element('div', { className: 'broken-notice' }, [
      element('p', { className: 'broken-notice-heading', textContent: MESSAGES.brokenPartsHeading }),
      element(
        'ul',
        {},
        brokenParts.map((part) => element('li', { textContent: MESSAGES.brokenParts[part] })),
      ),
    ]);
    notice.setAttribute('role', 'status');
    panel.append(notice);
  }
  panel.append(tabList, body);

  let activeTab: MenuTab = MENU_TABS[0];
  const tabButtons = MENU_TABS.map((tab) => {
    const button = element('button', { type: 'button', id: `tab-${tab}`, textContent: MESSAGES.menuTabs[tab] });
    button.setAttribute('role', 'tab');
    button.setAttribute('aria-controls', `tabpanel-${tab}`);
    button.addEventListener('click', () => showTab(tab));
    return button;
  });
  tabList.append(...tabButtons);

  function showTab(tab: MenuTab): void {
    activeTab = tab;
    tabButtons.forEach((button, index) => button.setAttribute('aria-selected', String(MENU_TABS[index] === tab)));
    for (const tabPanel of body.children) {
      (tabPanel as HTMLElement).hidden = (tabPanel as HTMLElement).dataset.tab !== tab;
    }
    body.scrollTop = 0;
  }

  function tabPanel(tab: MenuTab, children: Node[]): HTMLDivElement {
    const created = element('div', { className: 'tab-panel', id: `tabpanel-${tab}`, hidden: tab !== activeTab }, children);
    created.dataset.tab = tab;
    created.setAttribute('role', 'tabpanel');
    created.setAttribute('aria-labelledby', `tab-${tab}`);
    return created;
  }
  showTab(activeTab);

  const buildAvatarSection = createAvatarSection(() => void render());
  const buildKeywordSection = createKeywordSection(() => void render());
  const wishCountSection = createWishCountSection(() => rerenderIfOpen());

  const summary = element('p', { className: 'panel-summary' });
  function updateSummary(): void {
    summary.textContent = MESSAGES.excludedOnThisPage(options.countExcluded());
  }

  async function render(): Promise<void> {
    const state = await loadMenuState();
    header.replaceChildren(
      element('span', { className: 'panel-title', textContent: MESSAGES.extensionMenuLabel }),
      buildThemeControl(state.theme),
    );
    updateSummary();
    body.replaceChildren(
      tabPanel('boothPage', buildBoothPageSections(state)),
      tabPanel('badges', [buildBadgeSection(state)]),
      tabPanel('avatars', [buildAvatarSection(state.avatars)]),
      tabPanel('exclusion', [
        summary,
        wishCountSection.build(state.settings),
        buildDisplayModeSection(state.settings),
        buildExcludedShopSection(state.rules.shopSubdomains, state.shopNames),
        buildKeywordSection(state.rules.keywords),
      ]),
    );
    body.querySelector<HTMLInputElement>('.rename-form input')?.focus();
  }

  function setOpen(open: boolean): void {
    panel.hidden = !open;
    toggle.setAttribute('aria-expanded', String(open));
    if (open) void render();
    else wishCountSection.dismissSuggestion();
  }

  toggle.addEventListener('click', () => setOpen(panel.hidden));
  const onDocumentClick = (event: MouseEvent) => {
    if (!panel.hidden && !event.composedPath().includes(host)) setOpen(false);
  };
  const onKeydown = (event: KeyboardEvent) => {
    if (event.key === 'Escape' && !panel.hidden) setOpen(false);
  };
  document.addEventListener('click', onDocumentClick);
  document.addEventListener('keydown', onKeydown);

  // Pressing on a control saves the input being left, and replacing the control before the release would
  // lose the click, so renders wait for the release.
  let pointerPressed = false;
  let renderWaiting = false;
  const rerenderIfOpen = () => {
    if (pointerPressed) renderWaiting = true;
    else if (!panel.hidden) void render();
  };
  const onPointerRelease = () => {
    if (!pointerPressed) return;
    // The click comes right after the release.
    setTimeout(() => {
      pointerPressed = false;
      if (renderWaiting) rerenderIfOpen();
      renderWaiting = false;
    });
  };
  panel.addEventListener('pointerdown', (event) => {
    // Not on the scrollbar, whose release browsers do not always report.
    if ((event.target as Element).closest('button, label, a')) pointerPressed = true;
  });
  document.addEventListener('pointerup', onPointerRelease);
  document.addEventListener('pointercancel', onPointerRelease);
  const unwatchers = [
    ngRulesItem,
    settingsItem,
    themeItem,
    showFeaturedLinksItem,
    showRecentlyViewedItem,
    searchIn3dModelsItem,
    forceEnglishItem,
    manualAvatarsItem,
    detectedAvatarsItem,
    avatarDisplayNamesItem,
    avatarOrderItem,
  ].map((item) => item.watch(rerenderIfOpen));

  const stopWatchingExcluded = options.onExcludedChange?.(() => {
    if (!panel.hidden) updateSummary();
  });

  function place(): void {
    const searchBox = document.querySelector<HTMLElement>(HEADER.searchBox);
    // getClientRects is empty when the box or an ancestor is display:none (mobile layout).
    const searchBoxVisible = searchBox !== null && searchBox.getClientRects().length > 0;
    if (searchBoxVisible) {
      host.classList.remove(FLOATING_CLASS);
      if (host.parentElement !== searchBox) searchBox.append(host);
    } else {
      host.classList.add(FLOATING_CLASS);
      if (host.parentElement !== document.body) document.body.append(host);
    }
  }

  // While floating, keep looking for the search box, which can appear after us.
  const stopPlacing = keepPlaced(place, () => host.isConnected && !host.classList.contains(FLOATING_CLASS));
  const onResize = () => place();
  window.addEventListener('resize', onResize);

  return () => {
    stopPlacing();
    window.removeEventListener('resize', onResize);
    document.removeEventListener('click', onDocumentClick);
    document.removeEventListener('keydown', onKeydown);
    document.removeEventListener('pointerup', onPointerRelease);
    document.removeEventListener('pointercancel', onPointerRelease);
    unwatchers.forEach((unwatch) => unwatch());
    stopWatchingExcluded?.();
    host.remove();
  };
}
