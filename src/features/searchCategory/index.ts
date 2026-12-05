import { HEADER } from '@/src/booth/selectors';
import { BOOTH_ORIGIN, getLanguage } from '@/src/booth/urls';
import { searchIn3dModelsItem } from '@/src/storage/items';

// BOOTH accepts the Japanese category name in every language and redirects to the localized one
// (observed 2026-12-05: /en/browse/3Dモデル -> /en/browse/3D%20Models).
const THREE_D_MODELS_CATEGORY = '3Dモデル';
// On a category page BOOTH's own search keeps that category, which the user chose deliberately.
const CATEGORY_PAGE_PATTERN = /\/browse\//;
const QUERY_PARAMETER = 'q';

export function categorySearchUrl(query: string, pathname: string): string {
  const url = new URL(`/${getLanguage(pathname)}/browse/${encodeURIComponent(THREE_D_MODELS_CATEGORY)}`, BOOTH_ORIGIN);
  url.searchParams.set(QUERY_PARAMETER, query);
  return url.href;
}

/**
 * Narrows searches from BOOTH's header search box to the 3D model category while the setting is on.
 * Returns a function that stops it.
 */
export function startSearchCategoryDefault(navigate: (url: string) => void = (url) => location.assign(url)): () => void {
  // Cached because the submit handler must decide synchronously, before BOOTH's own handler runs.
  let enabled = searchIn3dModelsItem.fallback;
  let changedBeforeRead = false;
  void searchIn3dModelsItem.getValue().then((value) => {
    // A change seen by the watcher first is newer than this read.
    if (!changedBeforeRead) enabled = value;
  });
  const unwatch = searchIn3dModelsItem.watch((value) => {
    changedBeforeRead = true;
    enabled = value;
  });

  const onSubmit = (event: SubmitEvent) => {
    if (!enabled || CATEGORY_PAGE_PATTERN.test(location.pathname)) return;
    const form = event.target;
    if (!(form instanceof HTMLFormElement) || !form.matches(HEADER.searchForm)) return;
    const query = form.querySelector('input')?.value.trim() ?? '';
    if (query === '') return;
    event.preventDefault();
    // BOOTH's React handler navigates to its own search page; it must not run as well.
    event.stopImmediatePropagation();
    navigate(categorySearchUrl(query, location.pathname));
  };
  // Capture on window runs before React's listener on its root element.
  window.addEventListener('submit', onSubmit, true);

  return () => {
    unwatch();
    window.removeEventListener('submit', onSubmit, true);
  };
}
