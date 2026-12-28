import { shopUrl } from '@/src/booth/urls';
import { compileKeyword } from '@/src/features/ngFilter/matcher';
import type { NgDisplayMode, Settings } from '@/src/storage/items';
import { addExcludedKeyword, removeExcludedKeyword, removeExcludedShop } from '@/src/storage/ngRules';
import { updateSettings } from '@/src/storage/settings';
import { element } from '@/src/ui/dom';
import { MESSAGES } from '@/src/ui/messages';
import { errorMessage, externalLink, linkButton, optionButtons } from './controls';

const DISPLAY_MODES: readonly NgDisplayMode[] = ['hide', 'dim', 'collapse'];

export function buildDisplayModeSection(settings: Settings): HTMLElement {
  const buttons = optionButtons(
    DISPLAY_MODES,
    settings.ngDisplayMode,
    MESSAGES.displayModes,
    (mode) => void updateSettings(() => ({ ngDisplayMode: mode })),
  );
  return element('section', {}, [
    element('h3', { textContent: MESSAGES.displayModeHeading }),
    element('div', { className: 'segmented' }, buttons),
    element('p', { className: 'hint', textContent: MESSAGES.displayModeHint }),
  ]);
}

export function buildExcludedShopSection(
  shopSubdomains: readonly string[],
  shopNames: Readonly<Record<string, string>>,
): HTMLElement {
  const shopRow = (subdomain: string) =>
    element('li', {}, [
      externalLink({ href: shopUrl(subdomain), textContent: shopNames[subdomain] ?? subdomain }),
      linkButton(MESSAGES.removeNgRule, () => void removeExcludedShop(subdomain)),
    ]);
  return element('section', {}, [
    element('h3', { textContent: MESSAGES.excludedShopsHeading(shopSubdomains.length) }),
    shopSubdomains.length
      ? element('ul', {}, shopSubdomains.map(shopRow))
      : element('p', { className: 'empty', textContent: MESSAGES.noExcludedShops }),
  ]);
}

/** Returns a builder for the keyword section that remembers the unfinished input between renders. */
export function createKeywordSection(rerender: () => void): (keywords: readonly string[]) => HTMLElement {
  let error = '';
  // Survives re-renders so a rejected pattern can be corrected instead of retyped.
  let draft = '';

  function buildForm(): HTMLFormElement {
    const input = element('input', { type: 'text', placeholder: MESSAGES.keywordPlaceholder, value: draft });
    input.addEventListener('input', () => {
      draft = input.value;
    });
    const form = element('form', { className: 'keyword-form' }, [
      input,
      element('button', { type: 'submit', textContent: MESSAGES.addKeyword }),
    ]);
    form.addEventListener('submit', (event) => {
      event.preventDefault();
      const pattern = input.value.trim();
      if (pattern === '') return;
      if (!compileKeyword(pattern)) {
        error = MESSAGES.invalidKeyword;
        rerender();
        return;
      }
      error = '';
      draft = '';
      void addExcludedKeyword(pattern);
    });
    return form;
  }

  const keywordRow = (pattern: string) =>
    element('li', {}, [
      element('span', { className: 'keyword', textContent: pattern }),
      linkButton(MESSAGES.removeNgRule, () => void removeExcludedKeyword(pattern)),
    ]);

  return (keywords) =>
    element('section', {}, [
      element('h3', { textContent: MESSAGES.excludedKeywordsHeading(keywords.length) }),
      buildForm(),
      ...errorMessage(error),
      element('ul', {}, keywords.map(keywordRow)),
      element('p', { className: 'hint', textContent: MESSAGES.keywordHint }),
    ]);
}
