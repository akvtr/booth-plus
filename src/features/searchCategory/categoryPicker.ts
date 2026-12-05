import { HEADER } from '@/src/booth/selectors';
import { MESSAGES } from '@/src/ui/messages';
import {
  ALL_CATEGORIES,
  THREE_D_MODEL_CATEGORIES,
  TOP_LEVEL_CATEGORIES,
  type SearchCategory,
} from './categories';
import styles from './categoryPicker.css?inline';

const HOST_TAG = 'booth-plus-search-category';
const SVG_NAMESPACE = 'http://www.w3.org/2000/svg';
const CHEVRON_PATH = 'M3 4.5 6 7.5 9 4.5';
const CHECK_PATH = 'm3 7.5 2.5 2.5L11 4.5';
const ICON_VIEW_BOX = '0 0 12 12';
const CHECK_VIEW_BOX = '0 0 14 14';
// Read by searchBar.css to keep the typed text clear of the picker.
const WIDTH_PROPERTY = '--bp-search-category-width';

export interface CategoryPicker {
  readonly selected: SearchCategory;
  remove(): void;
}

function icon(className: string, viewBox: string, definition: string): SVGSVGElement {
  const svg = document.createElementNS(SVG_NAMESPACE, 'svg');
  svg.setAttribute('class', className);
  svg.setAttribute('viewBox', viewBox);
  svg.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS(SVG_NAMESPACE, 'path');
  path.setAttribute('d', definition);
  svg.append(path);
  return svg;
}

function heading(text: string): HTMLDivElement {
  const element = document.createElement('div');
  element.className = 'heading';
  element.setAttribute('role', 'presentation');
  element.textContent = text;
  return element;
}

function categoryLabel(category: SearchCategory): string {
  return category === ALL_CATEGORIES ? MESSAGES.searchCategoryAll : category;
}

/**
 * Puts a category picker inside BOOTH's header search box, left of its search button.
 * The search itself is left to the caller, which reads `selected` when the form is submitted.
 */
export function mountCategoryPicker(initial: SearchCategory): CategoryPicker {
  let selected = initial;

  const host = document.createElement(HOST_TAG);
  const shadow = host.attachShadow({ mode: 'open' });
  const style = document.createElement('style');
  style.textContent = styles;

  const pill = document.createElement('button');
  pill.type = 'button';
  pill.className = 'pill';
  pill.setAttribute('aria-haspopup', 'menu');
  pill.setAttribute('aria-expanded', 'false');
  const pillLabel = document.createElement('span');
  pillLabel.className = 'pill-label';
  pill.append(pillLabel, icon('chevron', ICON_VIEW_BOX, CHEVRON_PATH));

  const menu = document.createElement('div');
  menu.className = 'menu';
  menu.setAttribute('role', 'menu');
  menu.setAttribute('aria-label', MESSAGES.searchCategoryLabel);
  menu.hidden = true;

  const options: { category: SearchCategory; button: HTMLButtonElement }[] = [];
  const option = (category: SearchCategory): HTMLButtonElement => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'option';
    button.setAttribute('role', 'menuitemradio');
    button.tabIndex = -1;
    const label = document.createElement('span');
    label.className = 'option-label';
    label.textContent = categoryLabel(category);
    button.append(label, icon('check', CHECK_VIEW_BOX, CHECK_PATH));
    button.addEventListener('click', () => choose(category));
    options.push({ category, button });
    return button;
  };
  const separator = document.createElement('div');
  separator.className = 'separator';
  separator.setAttribute('role', 'separator');
  menu.append(
    heading(MESSAGES.searchCategoryThreeDHeading),
    ...THREE_D_MODEL_CATEGORIES.map(option),
    separator,
    heading(MESSAGES.searchCategoryAllHeading),
    option(ALL_CATEGORIES),
    ...TOP_LEVEL_CATEGORIES.map(option),
  );

  shadow.append(style, pill, menu);

  function showSelection(): void {
    const label = categoryLabel(selected);
    pillLabel.textContent = label;
    pill.title = label;
    pill.setAttribute('aria-label', `${MESSAGES.searchCategoryLabel}: ${label}`);
    for (const { category, button } of options) {
      button.setAttribute('aria-checked', String(category === selected));
    }
  }

  function setOpen(open: boolean): void {
    menu.hidden = !open;
    pill.setAttribute('aria-expanded', String(open));
    if (!open) return;
    const checked = options.find(({ category }) => category === selected) ?? options[0];
    // The menu opens at its top, the 3D model section, even when the checked option is further down.
    menu.scrollTop = 0;
    checked?.button.focus({ preventScroll: true });
  }

  function choose(category: SearchCategory): void {
    selected = category;
    showSelection();
    setOpen(false);
    // Back to the keywords, so Enter searches in the category just chosen.
    host.closest('form')?.querySelector('input')?.focus();
  }

  function moveFocus(event: KeyboardEvent): void {
    const buttons = options.map(({ button }) => button);
    const current = buttons.indexOf(shadow.activeElement as HTMLButtonElement);
    const last = buttons.length - 1;
    const targets: Record<string, number> = {
      ArrowDown: current >= last ? 0 : current + 1,
      ArrowUp: current <= 0 ? last : current - 1,
      Home: 0,
      End: last,
    };
    const target = targets[event.key];
    if (target === undefined) return;
    event.preventDefault();
    buttons[target]?.focus();
  }

  pill.addEventListener('click', () => setOpen(menu.hidden));
  menu.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      setOpen(false);
      pill.focus();
    } else if (event.key === 'Tab') {
      setOpen(false);
    } else {
      moveFocus(event);
    }
  });
  const onDocumentClick = (event: MouseEvent) => {
    if (!menu.hidden && !event.composedPath().includes(host)) setOpen(false);
  };
  document.addEventListener('click', onDocumentClick);

  const resizeObserver = new ResizeObserver(() => {
    host.parentElement?.style.setProperty(WIDTH_PROPERTY, `${host.offsetWidth}px`);
  });
  resizeObserver.observe(host);

  function place(): void {
    const form = document.querySelector<HTMLFormElement>(HEADER.searchForm);
    if (form !== null && host.parentElement !== form) form.append(host);
  }

  showSelection();
  place();
  // BOOTH renders the header with React: the form can appear after us or be re-rendered without
  // our host. Re-place in either case, at most once per frame.
  let placeScheduled = false;
  const mutationObserver = new MutationObserver(() => {
    if (host.isConnected || placeScheduled) return;
    placeScheduled = true;
    requestAnimationFrame(() => {
      placeScheduled = false;
      place();
    });
  });
  mutationObserver.observe(document.body, { childList: true, subtree: true });

  return {
    get selected() {
      return selected;
    },
    remove() {
      mutationObserver.disconnect();
      resizeObserver.disconnect();
      document.removeEventListener('click', onDocumentClick);
      host.parentElement?.style.removeProperty(WIDTH_PROPERTY);
      host.remove();
    },
  };
}
