import type { WxtStorageItem } from 'wxt/utils/storage';
import { MARKET_PAGE, TOP_PAGE } from '@/src/booth/selectors';
import { followItem } from '@/src/storage/followItem';
import { showFeaturedLinksItem, showRecentlyViewedItem } from '@/src/storage/items';

interface ToggleableSection {
  // true shows the section; every section defaults to hidden.
  showItem: WxtStorageItem<boolean, Record<string, unknown>>;
  selector: string;
}

const SECTIONS: readonly ToggleableSection[] = [
  { showItem: showFeaturedLinksItem, selector: TOP_PAGE.featuredLinksSection },
  { showItem: showRecentlyViewedItem, selector: MARKET_PAGE.recentlyViewedSection },
];

const hideRule = (selector: string) => `${selector} { display: none !important; }`;

/** Hides one section with its own rule, following its setting. Returns a function that undoes it. */
function startSection({ showItem, selector }: ToggleableSection): () => void {
  // Starts hidden, matching the default, so a hidden section never flashes in before the read.
  const style = document.createElement('style');
  style.textContent = hideRule(selector);
  // At document_start there may be no <head> yet; a <style> under <html> applies all the same.
  document.documentElement.append(style);

  const unwatch = followItem(showItem, (show) => {
    style.textContent = show ? '' : hideRule(selector);
  });

  return () => {
    unwatch();
    style.remove();
  };
}

/**
 * Hides BOOTH's own page sections the user turned off, injecting the rules before the page renders.
 * Returns a function that restores the sections.
 */
export function startBoothSectionVisibility(): () => void {
  const stops = SECTIONS.map(startSection);
  return () => stops.forEach((stop) => stop());
}
