import { TOP_PAGE } from '@/src/booth/selectors';
import { showFeaturedLinksItem } from '@/src/storage/items';

const HIDE_FEATURED_LINKS_CSS = `${TOP_PAGE.featuredLinksSection} { display: none !important; }`;

/**
 * Hides BOOTH's own page sections the user turned off. The rules are injected before the page
 * renders and start out hidden, matching the default, so a hidden section never flashes into view.
 * Returns a function that restores the sections.
 */
export function startBoothSectionVisibility(): () => void {
  const style = document.createElement('style');
  style.textContent = HIDE_FEATURED_LINKS_CSS;
  // At document_start there may be no <head> yet; a <style> under <html> applies all the same.
  document.documentElement.append(style);

  const apply = (showFeaturedLinks: boolean) => {
    style.textContent = showFeaturedLinks ? '' : HIDE_FEATURED_LINKS_CSS;
  };
  let changedBeforeRead = false;
  void showFeaturedLinksItem.getValue().then((show) => {
    // A change seen by the watcher first is newer than this read.
    if (!changedBeforeRead) apply(show);
  });
  const unwatch = showFeaturedLinksItem.watch((show) => {
    changedBeforeRead = true;
    apply(show);
  });

  return () => {
    unwatch();
    style.remove();
  };
}
