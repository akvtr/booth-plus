import type { Settings } from '@/src/storage/items';
import { updateSettings } from '@/src/storage/settings';
import { element } from '@/src/ui/dom';
import { MESSAGES } from '@/src/ui/messages';
import { checkbox, errorMessage, linkButton } from './controls';

/** Reads a whole number of 0 or more, also in full-width digits; null for anything else. */
export function parseWishCountThreshold(text: string): number | null {
  const normalized = text.normalize('NFKC').trim();
  if (!/^\d+$/.test(normalized)) return null;
  const threshold = Number(normalized);
  return Number.isSafeInteger(threshold) ? threshold : null;
}

export interface WishCountSection {
  build(settings: Settings): HTMLElement;
  /** The suggestion is shown only until the menu closes. */
  dismissSuggestion(): void;
}

/** The section remembers a rejected number, and whether it is suggesting infinite scroll, between renders. */
export function createWishCountSection(rerender: () => void): WishCountSection {
  // The input's text while it differs from the saved number.
  let draft: string | null = null;
  let error = '';
  let suggesting = false;

  function commit(text: string): void {
    const threshold = parseWishCountThreshold(text);
    if (threshold === null) {
      draft = text;
      error = MESSAGES.invalidWishCount;
    } else {
      draft = null;
      error = '';
      void updateSettings(() => ({ wishCountThreshold: threshold })).then(rerender);
      return;
    }
    rerender();
  }

  function toggle(checked: boolean): void {
    if (!checked) {
      suggesting = false;
      void updateSettings(() => ({ hideLowWishItems: false }));
      return;
    }
    if (draft !== null && parseWishCountThreshold(draft) === null) {
      error = MESSAGES.invalidWishCount;
      rerender();
      return;
    }
    void updateSettings((settings) => {
      suggesting = !settings.infiniteScrollSuggested && !settings.infiniteScroll;
      return { hideLowWishItems: true, infiniteScrollSuggested: true };
    });
  }

  function buildThresholdForm(settings: Settings): HTMLFormElement {
    const input = element('input', {
      type: 'text',
      inputMode: 'numeric',
      autocomplete: 'off',
      value: draft ?? String(settings.wishCountThreshold),
    });
    input.setAttribute('aria-label', MESSAGES.wishCountThreshold);
    input.setAttribute('aria-invalid', String(error !== ''));
    input.addEventListener('input', () => {
      draft = input.value;
    });
    input.addEventListener('change', () => commit(input.value));
    const form = element('form', { className: 'threshold-form' }, [
      element('label', {}, [MESSAGES.wishCountThresholdBefore, input, MESSAGES.wishCountThresholdAfter]),
    ]);
    form.addEventListener('submit', (event) => {
      event.preventDefault();
      commit(input.value);
    });
    return form;
  }

  function buildSuggestion(): HTMLElement {
    const accept = element('button', { type: 'button', textContent: MESSAGES.turnOnInfiniteScroll });
    accept.addEventListener('click', () => {
      suggesting = false;
      void updateSettings(() => ({ infiniteScroll: true }));
    });
    const decline = linkButton(MESSAGES.notNow, () => {
      suggesting = false;
      rerender();
    });
    const suggestion = element('div', { className: 'suggestion' }, [
      element('p', { textContent: MESSAGES.infiniteScrollSuggestion }),
      element('div', { className: 'suggestion-actions' }, [accept, decline]),
    ]);
    suggestion.setAttribute('role', 'status');
    return suggestion;
  }

  return {
    build: (settings) =>
      element('section', { className: 'wish-count' }, [
        element('h3', { textContent: MESSAGES.wishCountHeading }),
        checkbox(MESSAGES.hideLowWishItems, settings.hideLowWishItems, toggle),
        buildThresholdForm(settings),
        ...errorMessage(error),
        ...(suggesting && !settings.infiniteScroll ? [buildSuggestion()] : []),
        element('p', { className: 'hint', textContent: MESSAGES.wishCountHint }),
      ]),
    dismissSuggestion() {
      suggesting = false;
    },
  };
}
