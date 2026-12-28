import { parseCard, type ItemCard } from '@/src/booth/card';
import { LEGACY_CARD } from '@/src/booth/selectors';
import { ngRulesItem, settingsItem, type NgDisplayMode, type NgRules } from '@/src/storage/items';
import { addExcludedShop, removeExcludedKeyword, removeExcludedShop } from '@/src/storage/ngRules';
import { createBrandMark } from '@/src/ui/brandMark';
import type { CardMenuItem } from '@/src/ui/cardMenu';
import { element as createElement } from '@/src/ui/dom';
import { MESSAGES } from '@/src/ui/messages';
import { createNgMatcher, type NgReason } from './matcher';
import { createWishCountRule, findMainCardLists } from './wishCountRule';
import './ngFilter.css';

const OVERLAY_CLASS = 'bp-ng-overlay';
const FRAME_CLASS = 'bp-ng-frame';
const EMPTY_NOTICE_CLASS = 'bp-empty-results';

function describeReason(reason: NgReason, card: ItemCard): string {
  return reason.kind === 'shop'
    ? MESSAGES.ngReasonShop(card.shopName)
    : MESSAGES.ngReasonKeyword(reason.value);
}

export interface NgFilter {
  handleCard(card: ItemCard): void;
  menuItems: readonly CardMenuItem[];
  countExcluded(): number;
  /** Gets what is needed to filter a page that infinite scroll is about to add, so its cards do not vanish later. */
  prepareAddedPage(cardList: HTMLElement): Promise<void>;
  /** Whether hiding by wish count is on and none of the added page's cards are shown. */
  hidesWholePage(cardList: HTMLElement): boolean;
  /** Calls back after cards were filtered. Returns a function that stops the calls. */
  onFiltered(listener: () => void): () => void;
  dispose(): void;
}

export interface NgFilterOptions {
  // On a shop's own page its items are what the user came to see, so its shop rule is not applied.
  exemptShopSubdomain?: string | null;
}

/**
 * Hides, dims or collapses cards matching NG shops/keywords, and hides cards with few wishes; re-applies when
 * rules, settings or wish counts change.
 */
export async function createNgFilter(options: NgFilterOptions = {}): Promise<NgFilter> {
  const exemptShop = options.exemptShopSubdomain?.toLowerCase() ?? null;
  const createMatcher = (rules: NgRules) =>
    createNgMatcher(
      exemptShop
        ? { ...rules, shopSubdomains: rules.shopSubdomains.filter((shop) => shop.toLowerCase() !== exemptShop) }
        : rules,
    );
  let matcher = createMatcher(await ngRulesItem.getValue());
  const initialSettings = await settingsItem.getValue();
  let displayMode: NgDisplayMode = initialSettings.ngDisplayMode;
  const wishCountRule = createWishCountRule(initialSettings, (cardElements) => {
    if (!wishCountRule.isOn()) return;
    const changed = new Set(cardElements);
    cards.filter((card) => changed.has(card.element)).forEach(apply);
    scheduleFiltered();
  });
  let cards: ItemCard[] = [];
  // Cards the user chose to show anyway on this page view.
  const revealed = new WeakSet<HTMLElement>();
  const emptyNotice = createElement('p', { className: EMPTY_NOTICE_CLASS });
  emptyNotice.setAttribute('role', 'status');
  const filteredListeners = new Set<() => void>();
  let filteredScheduled = false;
  let disposed = false;

  function buildOverlay(card: ItemCard, reason: NgReason): HTMLElement {
    const overlay = document.createElement('div');
    overlay.className = OVERLAY_CLASS;

    const mark = document.createElement('span');
    mark.className = 'bp-brand-mark';
    mark.append(createBrandMark());

    const description = document.createElement('span');
    description.textContent = describeReason(reason, card);

    const actions = document.createElement('div');
    actions.className = 'bp-ng-overlay__actions';
    const addAction = (label: string, onClick: () => void) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'bp-link-button';
      button.textContent = label;
      button.addEventListener('click', (event) => {
        event.preventDefault();
        event.stopPropagation();
        onClick();
      });
      actions.append(button);
    };
    addAction(MESSAGES.reveal, () => {
      revealed.add(card.element);
      apply(card);
    });
    addAction(MESSAGES.removeNgRule, () =>
      void (reason.kind === 'shop' ? removeExcludedShop(reason.value) : removeExcludedKeyword(reason.value)),
    );

    overlay.append(mark, description, actions);
    return overlay;
  }

  function apply(card: ItemCard): void {
    const element = card.element;
    card.frame.querySelector(`:scope > .${OVERLAY_CLASS}`)?.remove();
    delete element.dataset.bpNg;
    delete card.frame.dataset.bpNgFrame;

    // Comes before the shop and keyword rules, which only take effect on cards this leaves visible.
    if (wishCountRule.hides(card)) {
      element.dataset.bpNg = 'hide';
      return;
    }
    const reason = matcher(card);
    if (!reason || revealed.has(element)) return;
    element.dataset.bpNg = displayMode;
    // Visual effects go on the frame: some card roots are display:contents and cannot be dimmed.
    card.frame.classList.add(FRAME_CLASS);
    card.frame.dataset.bpNgFrame = displayMode;
    if (displayMode === 'collapse') card.frame.append(buildOverlay(card, reason));
  }

  function applyAll(): void {
    cards = cards.filter((card) => card.element.isConnected);
    cards.forEach(apply);
    scheduleFiltered();
  }

  function updateEmptyNotice(): void {
    if (!wishCountRule.isOn()) {
      emptyNotice.remove();
      return;
    }
    const cardLists = findMainCardLists();
    const shownCards = cardLists.flatMap((cardList) =>
      [...cardList.querySelectorAll<HTMLElement>(LEGACY_CARD.root)].filter((card) => card.dataset.bpNg !== 'hide'),
    );
    const emptied =
      shownCards.length === 0 && cards.some((card) => card.element.isConnected && wishCountRule.hides(card));
    if (!emptied) {
      emptyNotice.remove();
      return;
    }
    if (emptyNotice.isConnected) return;
    cardLists[0]?.before(emptyNotice);
    // Filled in after it is on the page, so screen readers announce it.
    emptyNotice.textContent = MESSAGES.allHiddenByWishCount;
  }

  // Once for a batch of cards, after all of them were filtered.
  function scheduleFiltered(): void {
    if (filteredScheduled) return;
    filteredScheduled = true;
    queueMicrotask(() => {
      filteredScheduled = false;
      if (disposed) return;
      updateEmptyNotice();
      filteredListeners.forEach((listener) => listener());
    });
  }

  const unwatchRules = ngRulesItem.watch((rules) => {
    matcher = createMatcher(rules);
    applyAll();
  });
  const unwatchSettings = settingsItem.watch((settings) => {
    displayMode = settings.ngDisplayMode;
    wishCountRule.setSettings(settings);
    applyAll();
  });

  return {
    handleCard(card) {
      cards.push(card);
      apply(card);
      wishCountRule.watchCard(card);
      scheduleFiltered();
    },
    menuItems: [
      {
        label: () => MESSAGES.excludeShop,
        onSelect: (card) => void addExcludedShop(card.shopSubdomain, card.shopName),
      },
    ],
    countExcluded() {
      return cards.filter((card) => card.element.isConnected && card.element.dataset.bpNg).length;
    },
    prepareAddedPage: (cardList) => wishCountRule.prepareAddedPage(cardList),
    hidesWholePage(cardList) {
      if (!wishCountRule.isOn()) return false;
      const addedCards = [...cardList.querySelectorAll<HTMLElement>(LEGACY_CARD.root)].map(parseCard);
      return (
        addedCards.length > 0 &&
        addedCards.every(
          (card) => card && (wishCountRule.hides(card) || (displayMode === 'hide' && matcher(card) !== null)),
        )
      );
    },
    onFiltered(listener) {
      filteredListeners.add(listener);
      return () => filteredListeners.delete(listener);
    },
    dispose() {
      disposed = true;
      wishCountRule.dispose();
      emptyNotice.remove();
      unwatchRules();
      unwatchSettings();
    },
  };
}
