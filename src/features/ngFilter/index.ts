import type { ItemCard } from '@/src/booth/card';
import { ngRulesItem, settingsItem, type NgDisplayMode, type NgRules } from '@/src/storage/items';
import { addExcludedShop, removeExcludedKeyword, removeExcludedShop } from '@/src/storage/ngRules';
import { createBrandMark } from '@/src/ui/brandMark';
import type { CardMenuItem } from '@/src/ui/cardMenu';
import { MESSAGES } from '@/src/ui/messages';
import { createNgMatcher, type NgReason } from './matcher';
import './ngFilter.css';

const OVERLAY_CLASS = 'bp-ng-overlay';
const FRAME_CLASS = 'bp-ng-frame';

function describeReason(reason: NgReason, card: ItemCard): string {
  return reason.kind === 'shop'
    ? MESSAGES.ngReasonShop(card.shopName)
    : MESSAGES.ngReasonKeyword(reason.value);
}

export interface NgFilter {
  handleCard(card: ItemCard): void;
  menuItems: readonly CardMenuItem[];
  countExcluded(): number;
  dispose(): void;
}

export interface NgFilterOptions {
  // On a shop's own page its items are what the user came to see, so its shop rule is not applied.
  exemptShopSubdomain?: string | null;
}

/** Hides, dims or collapses cards matching NG shops/keywords; re-applies when rules or settings change. */
export async function createNgFilter(options: NgFilterOptions = {}): Promise<NgFilter> {
  const exemptShop = options.exemptShopSubdomain?.toLowerCase() ?? null;
  const createMatcher = (rules: NgRules) =>
    createNgMatcher(
      exemptShop
        ? { ...rules, shopSubdomains: rules.shopSubdomains.filter((shop) => shop.toLowerCase() !== exemptShop) }
        : rules,
    );
  let matcher = createMatcher(await ngRulesItem.getValue());
  let displayMode: NgDisplayMode = (await settingsItem.getValue()).ngDisplayMode;
  let cards: ItemCard[] = [];
  // Cards the user chose to show anyway on this page view.
  const revealed = new WeakSet<HTMLElement>();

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
  }

  const unwatchRules = ngRulesItem.watch((rules) => {
    matcher = createMatcher(rules);
    applyAll();
  });
  const unwatchSettings = settingsItem.watch((settings) => {
    displayMode = settings.ngDisplayMode;
    applyAll();
  });

  return {
    handleCard(card) {
      cards.push(card);
      apply(card);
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
    dispose() {
      unwatchRules();
      unwatchSettings();
    },
  };
}
