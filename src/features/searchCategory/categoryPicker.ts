import { HEADER } from '@/src/booth/selectors';
import { createShadowHost, keepPlaced, svgIcon } from '@/src/ui/dom';
import { MESSAGES } from '@/src/ui/messages';
import { ALL_CATEGORIES, THREE_D_MODEL_CATEGORIES, THREE_D_MODELS_CATEGORY, type SearchCategory } from './categories';
import styles from './categoryPicker.css?inline';

const HOST_TAG = 'booth-plus-search-category';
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

const SUBCATEGORY_CLASS = 'subcategory';

// The pill names the category the search runs in.
function categoryLabel(category: SearchCategory): string {
  return category === ALL_CATEGORIES ? MESSAGES.searchCategoryAll : MESSAGES.categoryName(category);
}

// The menu names what choosing each entry does, since the 3D model category sits above its own children.
function optionLabel(category: SearchCategory): string {
  if (category === ALL_CATEGORIES) return MESSAGES.searchCategoryClear;
  if (category === THREE_D_MODELS_CATEGORY) return MESSAGES.searchCategoryWholeThreeD;
  return MESSAGES.categoryName(category);
}

/**
 * Puts a category picker inside BOOTH's header search box, left of its search button.
 * The search itself is left to the caller, which reads `selected` when the form is submitted.
 */
export function mountCategoryPicker(initial: SearchCategory): CategoryPicker {
  let selected = initial;

  const { host, shadow } = createShadowHost(HOST_TAG, styles);

  const pill = document.createElement('button');
  pill.type = 'button';
  pill.className = 'pill';
  pill.setAttribute('aria-haspopup', 'menu');
  pill.setAttribute('aria-expanded', 'false');
  const pillLabel = document.createElement('span');
  pillLabel.className = 'pill-label';
  pill.append(pillLabel, svgIcon(ICON_VIEW_BOX, [CHEVRON_PATH], 'chevron'));

  const menu = document.createElement('div');
  menu.className = 'menu';
  menu.setAttribute('role', 'menu');
  menu.setAttribute('aria-label', MESSAGES.searchCategoryLabel);
  menu.hidden = true;

  const options: { category: SearchCategory; button: HTMLButtonElement }[] = [];
  const option = (category: SearchCategory, isSubcategory = false): HTMLButtonElement => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = isSubcategory ? `option ${SUBCATEGORY_CLASS}` : 'option';
    button.setAttribute('role', 'menuitemradio');
    button.tabIndex = -1;
    const label = document.createElement('span');
    label.className = 'option-label';
    label.textContent = optionLabel(category);
    button.append(label, svgIcon(CHECK_VIEW_BOX, [CHECK_PATH], 'check'));
    button.addEventListener('click', () => choose(category));
    options.push({ category, button });
    return button;
  };
  const separator = document.createElement('div');
  separator.className = 'separator';
  separator.setAttribute('role', 'separator');
  menu.append(
    option(ALL_CATEGORIES),
    separator,
    option(THREE_D_MODELS_CATEGORY),
    ...THREE_D_MODEL_CATEGORIES.map((category) => option(category, true)),
  );

  shadow.append(pill, menu);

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
  const stopPlacing = keepPlaced(place, () => host.isConnected);

  return {
    get selected() {
      return selected;
    },
    remove() {
      stopPlacing();
      resizeObserver.disconnect();
      document.removeEventListener('click', onDocumentClick);
      host.parentElement?.style.removeProperty(WIDTH_PROPERTY);
      host.remove();
    },
  };
}
