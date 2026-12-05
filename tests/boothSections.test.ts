import { afterEach, beforeEach, expect, it } from 'vitest';
import { fakeBrowser } from 'wxt/testing/fake-browser';
import { startBoothSectionVisibility } from '@/src/features/boothSections';
import { showFeaturedLinksItem, showRecentlyViewedItem } from '@/src/storage/items';

const flush = async () => {
  for (let i = 0; i < 5; i++) await new Promise((resolve) => setTimeout(resolve, 0));
};

// Markup of the top page sections as observed on 2026-12-05, trimmed to what the selector uses.
function renderTopPage(): { featuredLinks: HTMLElement; followedShops: HTMLElement } {
  document.body.innerHTML = `
    <main>
      <div class="market_section" id="featured">
        <div class="market_section-head market-top-custom-small-banners-head"><h2>注目のリンク</h2></div>
      </div>
      <div class="market_section" id="followed">
        <div class="market_section-head"><h2>フォローしているショップの新着</h2></div>
      </div>
    </main>`;
  return {
    featuredLinks: document.getElementById('featured')!,
    followedShops: document.getElementById('followed')!,
  };
}

const isHidden = (element: HTMLElement) => getComputedStyle(element).display === 'none';

let stop: () => void = () => {};

beforeEach(() => fakeBrowser.reset());
afterEach(() => {
  stop();
  document.body.innerHTML = '';
});

it('hides only the featured links section by default, even before the setting is read', async () => {
  const { featuredLinks, followedShops } = renderTopPage();
  stop = startBoothSectionVisibility();
  expect(isHidden(featuredLinks)).toBe(true);

  await flush();
  expect(isHidden(featuredLinks)).toBe(true);
  expect(isHidden(followedShops)).toBe(false);
});

it('shows the section when turned on and restores it when stopped', async () => {
  const { featuredLinks } = renderTopPage();
  stop = startBoothSectionVisibility();
  await showFeaturedLinksItem.setValue(true);
  await flush();
  expect(isHidden(featuredLinks)).toBe(false);

  await showFeaturedLinksItem.setValue(false);
  await flush();
  expect(isHidden(featuredLinks)).toBe(true);

  stop();
  expect(isHidden(featuredLinks)).toBe(false);
});

it('hides the recently viewed section by default and shows it when turned on', async () => {
  document.body.innerHTML = '<main><div class="recent_viewed_items_component" id="recent"></div></main>';
  const recentlyViewed = document.getElementById('recent')!;
  stop = startBoothSectionVisibility();
  await flush();
  expect(isHidden(recentlyViewed)).toBe(true);

  await showRecentlyViewedItem.setValue(true);
  await flush();
  expect(isHidden(recentlyViewed)).toBe(false);
});
