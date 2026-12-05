import { HEADER } from '@/src/booth/selectors';
import { followItem } from '@/src/storage/followItem';
import { searchIn3dModelsItem } from '@/src/storage/items';
import { ALL_CATEGORIES, categorySearchUrl, initialCategory } from './categories';
import { type CategoryPicker, mountCategoryPicker } from './categoryPicker';

// On a category page BOOTH's own search keeps that category, so "all categories" must be handled here.
const CATEGORY_PAGE_PATTERN = /\/browse\//;

/**
 * Adds a category picker to BOOTH's header search box while the setting is on, and sends header
 * searches to the chosen category. Returns a function that stops it.
 */
export function startSearchCategory(navigate: (url: string) => void = (url) => location.assign(url)): () => void {
  let picker: CategoryPicker | null = null;
  let stopped = false;
  const apply = (enabled: boolean) => {
    // The setting is read asynchronously and may arrive after the content script was invalidated.
    if (stopped) return;
    if (enabled && picker === null) {
      picker = mountCategoryPicker(initialCategory(location.pathname));
    } else if (!enabled && picker !== null) {
      picker.remove();
      picker = null;
    }
  };

  const unwatch = followItem(searchIn3dModelsItem, apply);

  const onSubmit = (event: SubmitEvent) => {
    if (picker === null) return;
    const form = event.target;
    if (!(form instanceof HTMLFormElement) || !form.matches(HEADER.searchForm)) return;
    const query = form.querySelector('input')?.value.trim() ?? '';
    if (query === '') return;
    const category = picker.selected;
    // BOOTH's own handler already searches every category from any other page.
    if (category === ALL_CATEGORIES && !CATEGORY_PAGE_PATTERN.test(location.pathname)) return;
    event.preventDefault();
    // BOOTH's React handler navigates to its own search page; it must not run as well.
    event.stopImmediatePropagation();
    navigate(categorySearchUrl(query, category, location.pathname));
  };
  // Capture on window runs before React's listener on its root element.
  window.addEventListener('submit', onSubmit, true);

  return () => {
    stopped = true;
    unwatch();
    window.removeEventListener('submit', onSubmit, true);
    picker?.remove();
  };
}
