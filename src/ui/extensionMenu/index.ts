import { fetchItemJson, ItemNotFoundError } from '@/src/booth/itemJson';
import { HEADER } from '@/src/booth/selectors';
import { getLanguage, itemPageUrl, LIBRARY_URL, shopUrl } from '@/src/booth/urls';
import { compileKeyword } from '@/src/features/ngFilter/matcher';
import {
  avatarDisplayNamesItem,
  avatarOrderItem,
  detectedAvatarsItem,
  librarySyncedAtItem,
  manualAvatarsItem,
  ngRulesItem,
  ownedItemsItem,
  searchIn3dModelsItem,
  settingsItem,
  shopDisplayNamesItem,
  showFeaturedLinksItem,
  showRecentlyViewedItem,
  themeItem,
  type NgDisplayMode,
  type Settings,
  type Theme,
} from '@/src/storage/items';
import {
  addExcludedKeyword,
  removeExcludedKeyword,
  removeExcludedShop,
} from '@/src/storage/ngRules';
import {
  addManualAvatar,
  loadOwnedAvatars,
  parseAvatarInput,
  removeManualAvatar,
  moveAvatarId,
  renameAvatar,
  saveAvatarOrder,
  type DropPosition,
  type OwnedAvatar,
} from '@/src/storage/ownedAvatars';
import { countOwnedItems } from '@/src/storage/ownedItems';
import { MESSAGES } from '@/src/ui/messages';
import styles from './extensionMenu.css?inline';

const HOST_TAG = 'booth-plus-menu';
const FLOATING_CLASS = 'bp-floating';
const DISPLAY_MODES: readonly NgDisplayMode[] = ['hide', 'dim', 'collapse'];
const THEMES: readonly Theme[] = ['light', 'dark', 'system'];
const MENU_TABS = ['exclusion', 'badges', 'avatars', 'boothPage'] as const;
type MenuTab = (typeof MENU_TABS)[number];
const DRAG_HANDLE_MARK = '⋮⋮';
const DRAGGING_CLASS = 'dragging';
const DROP_BEFORE_CLASS = 'drop-before';
const DROP_AFTER_CLASS = 'drop-after';

export interface ExtensionMenuOptions {
  countExcluded: () => number;
}

function element<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  properties: Partial<HTMLElementTagNameMap[K]> = {},
  children: (Node | string)[] = [],
): HTMLElementTagNameMap[K] {
  const created = Object.assign(document.createElement(tag), properties);
  created.append(...children);
  return created;
}

function linkButton(label: string, onClick: () => void): HTMLButtonElement {
  const button = element('button', { type: 'button', className: 'link-button', textContent: label });
  button.addEventListener('click', onClick);
  return button;
}

/**
 * Mounts the extension's own menu next to BOOTH's header search box, or as a floating
 * button in the bottom-left corner where the search box is not shown (mobile layout, other pages).
 * Returns a function that removes it.
 */
export function mountExtensionMenu(options: ExtensionMenuOptions): () => void {
  const host = document.createElement(HOST_TAG);
  const shadow = host.attachShadow({ mode: 'open' });
  shadow.append(element('style', { textContent: styles }));

  const toggle = element('button', {
    type: 'button',
    className: 'toggle',
    textContent: MESSAGES.brandMark,
    title: MESSAGES.extensionMenuLabel,
  });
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
  panel.append(header, tabList, body);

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

  let keywordError = '';
  // Survives re-renders so a rejected pattern can be corrected instead of retyped.
  let keywordDraft = '';
  let avatarError = '';
  let avatarDraft = '';
  // The avatar whose name is being edited, so a re-render keeps the edit field open.
  let renamingAvatarId: number | null = null;
  // Drag data cannot be read during dragover, so the dragged avatar is tracked here.
  let draggedAvatarId: number | null = null;

  function dropPositionAt(row: HTMLElement, clientY: number): DropPosition {
    const rect = row.getBoundingClientRect();
    return clientY < rect.top + rect.height / 2 ? 'before' : 'after';
  }

  function clearDropIndicators(row: HTMLElement): void {
    row.classList.remove(DROP_BEFORE_CLASS, DROP_AFTER_CLASS);
  }

  /** Lets a row be dragged onto another to change the badge priority. */
  function makeReorderable(row: HTMLLIElement, avatarId: number, orderedIds: readonly number[]): void {
    row.draggable = true;
    row.addEventListener('dragstart', (event) => {
      draggedAvatarId = avatarId;
      // Firefox starts a drag only when some data is set.
      event.dataTransfer?.setData('text/plain', String(avatarId));
      if (event.dataTransfer) event.dataTransfer.effectAllowed = 'move';
      row.classList.add(DRAGGING_CLASS);
    });
    row.addEventListener('dragend', () => {
      draggedAvatarId = null;
      row.classList.remove(DRAGGING_CLASS);
      row.parentElement?.querySelectorAll<HTMLElement>('li').forEach(clearDropIndicators);
    });
    row.addEventListener('dragover', (event) => {
      if (draggedAvatarId === null || draggedAvatarId === avatarId) return;
      // Accepting the drop requires cancelling dragover.
      event.preventDefault();
      if (event.dataTransfer) event.dataTransfer.dropEffect = 'move';
      const position = dropPositionAt(row, event.clientY);
      row.classList.toggle(DROP_BEFORE_CLASS, position === 'before');
      row.classList.toggle(DROP_AFTER_CLASS, position === 'after');
    });
    row.addEventListener('dragleave', () => clearDropIndicators(row));
    row.addEventListener('drop', (event) => {
      event.preventDefault();
      clearDropIndicators(row);
      if (draggedAvatarId === null) return;
      const nextIds = moveAvatarId(orderedIds, draggedAvatarId, avatarId, dropPositionAt(row, event.clientY));
      void saveAvatarOrder(nextIds);
    });
  }

  function avatarRow(avatar: OwnedAvatar, orderedIds: readonly number[]): HTMLLIElement {
    if (avatar.id === renamingAvatarId) {
      const input = element('input', {
        type: 'text',
        value: avatar.displayName,
        placeholder: MESSAGES.renameAvatarPlaceholder,
        title: avatar.name,
      });
      const finishRenaming = () => {
        renamingAvatarId = null;
        void render();
      };
      input.addEventListener('keydown', (event) => {
        if (event.key !== 'Escape') return;
        // Cancel only the edit; the document-level handler would close the whole menu.
        event.stopPropagation();
        finishRenaming();
      });
      const form = element('form', { className: 'avatar-form rename-form' }, [
        input,
        element('button', { type: 'submit', textContent: MESSAGES.saveAvatarName }),
      ]);
      form.addEventListener('submit', (event) => {
        event.preventDefault();
        void renameAvatar(avatar.id, input.value).then(finishRenaming);
      });
      return element('li', {}, [form]);
    }
    const handle = element('span', { className: 'drag-handle', textContent: DRAG_HANDLE_MARK });
    handle.setAttribute('aria-hidden', 'true');
    const link = element('a', {
      href: itemPageUrl(avatar.id),
      target: '_blank',
      rel: 'noopener',
      title: avatar.name,
      textContent: avatar.displayName,
    });
    // Otherwise dragging the name drags its URL instead of the row.
    link.draggable = false;
    const row = element('li', {}, [
      handle,
      link,
      element('span', { className: 'avatar-actions' }, [
        linkButton(MESSAGES.renameAvatar, () => {
          renamingAvatarId = avatar.id;
          void render();
        }),
        avatar.isManual
          ? linkButton(MESSAGES.removeAvatar, () => void removeManualAvatar(avatar.id))
          : element('span', { className: 'avatar-source', textContent: MESSAGES.detectedAvatarSource }),
      ]),
    ]);
    makeReorderable(row, avatar.id, orderedIds);
    return row;
  }

  async function addAvatarById(id: number): Promise<void> {
    try {
      const item = await fetchItemJson(id, getLanguage(location.pathname));
      avatarError = '';
      avatarDraft = '';
      await addManualAvatar({ id, name: item.name });
    } catch (error) {
      avatarError = error instanceof ItemNotFoundError ? MESSAGES.avatarNotFound : MESSAGES.avatarFetchFailed;
    }
    void render();
  }

  async function render(): Promise<void> {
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
      ]);

    const modeButtons = DISPLAY_MODES.map((mode) => {
      const button = element('button', { type: 'button', textContent: MESSAGES.displayModes[mode] });
      button.setAttribute('aria-pressed', String(settings.ngDisplayMode === mode));
      button.addEventListener('click', () => void settingsItem.setValue({ ...settings, ngDisplayMode: mode }));
      return button;
    });
    const modeSection = element('section', {}, [
      element('h3', { textContent: MESSAGES.displayModeHeading }),
      element('div', { className: 'segmented' }, modeButtons),
    ]);

    const themeButtons = THEMES.map((option) => {
      const button = element('button', { type: 'button', textContent: MESSAGES.themes[option] });
      button.setAttribute('aria-pressed', String(theme === option));
      button.addEventListener('click', () => void themeItem.setValue(option));
      return button;
    });
    const themeControl = element('div', { className: 'segmented compact', title: MESSAGES.themeHeading }, themeButtons);
    themeControl.setAttribute('role', 'group');
    themeControl.setAttribute('aria-label', MESSAGES.themeHeading);

    const shopList = rules.shopSubdomains.length
      ? element(
          'ul',
          {},
          rules.shopSubdomains.map((subdomain) =>
            element('li', {}, [
              element('a', {
                href: shopUrl(subdomain),
                target: '_blank',
                rel: 'noopener',
                textContent: shopNames[subdomain] ?? subdomain,
              }),
              linkButton(MESSAGES.removeNgRule, () => void removeExcludedShop(subdomain)),
            ]),
          ),
        )
      : element('p', { className: 'empty', textContent: MESSAGES.noExcludedShops });
    const shopSection = element('section', {}, [
      element('h3', { textContent: MESSAGES.excludedShopsHeading(rules.shopSubdomains.length) }),
      shopList,
    ]);

    const keywordInput = element('input', {
      type: 'text',
      placeholder: MESSAGES.keywordPlaceholder,
      value: keywordDraft,
    });
    keywordInput.addEventListener('input', () => {
      keywordDraft = keywordInput.value;
    });
    const keywordForm = element('form', { className: 'keyword-form' }, [
      keywordInput,
      element('button', { type: 'submit', textContent: MESSAGES.addKeyword }),
    ]);
    keywordForm.addEventListener('submit', (event) => {
      event.preventDefault();
      const pattern = keywordInput.value.trim();
      if (pattern === '') return;
      if (!compileKeyword(pattern)) {
        keywordError = MESSAGES.invalidKeyword;
        void render();
        return;
      }
      keywordError = '';
      keywordDraft = '';
      void addExcludedKeyword(pattern);
    });
    const keywordSection = element('section', {}, [
      element('h3', { textContent: MESSAGES.excludedKeywordsHeading(rules.keywords.length) }),
      keywordForm,
      ...(keywordError ? [element('p', { className: 'error', textContent: keywordError })] : []),
      element(
        'ul',
        {},
        rules.keywords.map((pattern) =>
          element('li', {}, [
            element('span', { className: 'keyword', textContent: pattern }),
            linkButton(MESSAGES.removeNgRule, () => void removeExcludedKeyword(pattern)),
          ]),
        ),
      ),
      element('p', { className: 'hint', textContent: MESSAGES.keywordHint }),
    ]);

    const settingToggle = (key: 'showOwnedBadge' | 'dimSeenItems' | 'glowSaleItems', label: string) => {
      const checkbox = element('input', { type: 'checkbox', checked: settings[key] });
      checkbox.addEventListener('change', () => {
        const next: Settings = { ...settings, [key]: checkbox.checked };
        void settingsItem.setValue(next);
      });
      return element('label', { className: 'checkbox' }, [checkbox, label]);
    };
    const badgeSection = element('section', {}, [
      element('h3', { textContent: MESSAGES.badgeSettingsHeading }),
      settingToggle('showOwnedBadge', MESSAGES.showOwnedBadge),
      settingToggle('dimSeenItems', MESSAGES.dimSeenItems),
      element('p', {
        className: 'hint',
        textContent: MESSAGES.ownedSummary(
          countOwnedItems(ownedItems),
          librarySyncedAt === null ? null : new Date(librarySyncedAt),
        ),
      }),
      element('a', {
        className: 'link-button',
        href: LIBRARY_URL,
        target: '_blank',
        rel: 'noopener',
        textContent: MESSAGES.openLibraryToSync,
      }),
    ]);

    const sectionToggle = (item: typeof showFeaturedLinksItem, checked: boolean, label: string) => {
      const checkbox = element('input', { type: 'checkbox', checked });
      checkbox.addEventListener('change', () => void item.setValue(checkbox.checked));
      return element('label', { className: 'checkbox' }, [checkbox, label]);
    };
    const boothPageSection = element('section', {}, [
      element('h3', { textContent: MESSAGES.boothPageHeading }),
      sectionToggle(showRecentlyViewedItem, showRecentlyViewed, MESSAGES.showRecentlyViewed),
      element('p', { className: 'hint', textContent: MESSAGES.recentlyViewedHint }),
      sectionToggle(showFeaturedLinksItem, showFeaturedLinks, MESSAGES.showFeaturedLinks),
    ]);
    const saleGlowSection = element('section', {}, [
      element('h3', { textContent: MESSAGES.saleGlowHeading }),
      settingToggle('glowSaleItems', MESSAGES.glowSaleItems),
      element('p', { className: 'hint', textContent: MESSAGES.saleGlowHint }),
    ]);
    const searchSection = element('section', {}, [
      element('h3', { textContent: MESSAGES.searchHeading }),
      sectionToggle(searchIn3dModelsItem, searchIn3dModels, MESSAGES.searchIn3dModels),
      element('p', { className: 'hint', textContent: MESSAGES.searchIn3dModelsHint }),
    ]);

    const avatarInput = element('input', {
      type: 'text',
      placeholder: MESSAGES.avatarInputPlaceholder,
      value: avatarDraft,
    });
    avatarInput.addEventListener('input', () => {
      avatarDraft = avatarInput.value;
    });
    const avatarForm = element('form', { className: 'avatar-form' }, [
      avatarInput,
      element('button', { type: 'submit', textContent: MESSAGES.addAvatar }),
    ]);
    avatarForm.addEventListener('submit', (event) => {
      event.preventDefault();
      if (avatarInput.value.trim() === '') return;
      const id = parseAvatarInput(avatarInput.value);
      if (id === null) {
        avatarError = MESSAGES.invalidAvatarInput;
        void render();
        return;
      }
      void addAvatarById(id);
    });
    const orderedAvatarIds = avatars.map((avatar) => avatar.id);
    const avatarSection = element('section', {}, [
      element('h3', { textContent: MESSAGES.ownedAvatarsHeading(avatars.length) }),
      avatarForm,
      ...(avatarError ? [element('p', { className: 'error', textContent: avatarError })] : []),
      avatars.length
        ? element(
            'ul',
            { className: 'avatar-list' },
            avatars.map((avatar) => avatarRow(avatar, orderedAvatarIds)),
          )
        : element('p', { className: 'empty', textContent: MESSAGES.noOwnedAvatars }),
      element('p', { className: 'hint', textContent: MESSAGES.ownedAvatarsHint }),
      ...(avatars.length > 1 ? [element('p', { className: 'hint', textContent: MESSAGES.avatarOrderHint })] : []),
    ]);

    header.replaceChildren(
      element('span', { className: 'panel-title', textContent: MESSAGES.extensionMenuLabel }),
      themeControl,
    );
    const summary = element('p', {
      className: 'panel-summary',
      textContent: MESSAGES.excludedOnThisPage(options.countExcluded()),
    });
    body.replaceChildren(
      tabPanel('exclusion', [summary, modeSection, shopSection, keywordSection]),
      tabPanel('badges', [badgeSection]),
      tabPanel('avatars', [avatarSection]),
      tabPanel('boothPage', [boothPageSection, saleGlowSection, searchSection]),
    );
    body.querySelector<HTMLInputElement>('.rename-form input')?.focus();
  }

  function setOpen(open: boolean): void {
    panel.hidden = !open;
    toggle.setAttribute('aria-expanded', String(open));
    if (open) void render();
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

  const rerenderIfOpen = () => {
    if (!panel.hidden) void render();
  };
  const unwatchRules = ngRulesItem.watch(rerenderIfOpen);
  const unwatchSettings = settingsItem.watch(rerenderIfOpen);
  const unwatchTheme = themeItem.watch(rerenderIfOpen);
  const unwatchShowFeaturedLinks = showFeaturedLinksItem.watch(rerenderIfOpen);
  const unwatchShowRecentlyViewed = showRecentlyViewedItem.watch(rerenderIfOpen);
  const unwatchSearchIn3dModels = searchIn3dModelsItem.watch(rerenderIfOpen);
  const unwatchManualAvatars = manualAvatarsItem.watch(rerenderIfOpen);
  const unwatchDetectedAvatars = detectedAvatarsItem.watch(rerenderIfOpen);
  const unwatchAvatarDisplayNames = avatarDisplayNamesItem.watch(rerenderIfOpen);
  const unwatchAvatarOrder = avatarOrderItem.watch(rerenderIfOpen);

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

  place();
  // BOOTH renders the header with React: the search box can appear after us (we start floating)
  // or be re-rendered without our host. Re-place in either case, at most once per frame.
  let placeScheduled = false;
  const observer = new MutationObserver(() => {
    const inSearchBox = host.isConnected && !host.classList.contains(FLOATING_CLASS);
    if (inSearchBox || placeScheduled) return;
    placeScheduled = true;
    requestAnimationFrame(() => {
      placeScheduled = false;
      place();
    });
  });
  observer.observe(document.body, { childList: true, subtree: true });
  const onResize = () => place();
  window.addEventListener('resize', onResize);

  return () => {
    observer.disconnect();
    window.removeEventListener('resize', onResize);
    document.removeEventListener('click', onDocumentClick);
    document.removeEventListener('keydown', onKeydown);
    unwatchRules();
    unwatchSettings();
    unwatchTheme();
    unwatchShowFeaturedLinks();
    unwatchShowRecentlyViewed();
    unwatchSearchIn3dModels();
    unwatchManualAvatars();
    unwatchDetectedAvatars();
    unwatchAvatarDisplayNames();
    unwatchAvatarOrder();
    host.remove();
  };
}
