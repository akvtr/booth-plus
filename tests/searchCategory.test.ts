import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { fakeBrowser } from 'wxt/testing/fake-browser';
import { categorySearchUrl, startSearchCategoryDefault } from '@/src/features/searchCategory';
import { searchIn3dModelsItem } from '@/src/storage/items';

const flush = async () => {
  for (let i = 0; i < 5; i++) await new Promise((resolve) => setTimeout(resolve, 0));
};

const THREE_D_MODELS_PATH = '/ja/browse/3D%E3%83%A2%E3%83%87%E3%83%AB';

// Header search markup as observed on 2026-12-05, trimmed to what the feature uses.
function renderHeader(query: string): HTMLFormElement {
  document.body.innerHTML = `
    <div class="item-search-box">
      <form class="item-search" action="https://booth.pm/ja/items" method="get">
        <input type="text" autocomplete="off">
        <button type="submit" aria-label="search"></button>
      </form>
    </div>`;
  document.querySelector('input')!.value = query;
  return document.querySelector('form')!;
}

// Stands in for BOOTH's React handler, which prevents the native submit and navigates itself.
function submit(form: HTMLFormElement): { boothHandled: boolean } {
  const result = { boothHandled: false };
  const boothHandler = (event: Event) => {
    event.preventDefault();
    result.boothHandled = true;
  };
  document.body.addEventListener('submit', boothHandler);
  form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
  document.body.removeEventListener('submit', boothHandler);
  return result;
}

let stop: () => void = () => {};

beforeEach(() => {
  fakeBrowser.reset();
  window.history.replaceState(null, '', '/ja');
});
afterEach(() => {
  stop();
  document.body.innerHTML = '';
});

it('builds a 3D model category search in the page language', () => {
  expect(categorySearchUrl('髪 ヘア', '/ja')).toBe(`https://booth.pm${THREE_D_MODELS_PATH}?q=%E9%AB%AA+%E3%83%98%E3%82%A2`);
  expect(categorySearchUrl('hair', '/en/items/1')).toBe('https://booth.pm/en/browse/3D%E3%83%A2%E3%83%87%E3%83%AB?q=hair');
});

it('sends a header search to the 3D model category by default, instead of BOOTH', async () => {
  const navigate = vi.fn();
  stop = startSearchCategoryDefault(navigate);
  await flush();

  expect(submit(renderHeader(' hair ')).boothHandled).toBe(false);
  expect(navigate).toHaveBeenCalledWith(`https://booth.pm${THREE_D_MODELS_PATH}?q=hair`);
});

it('leaves the search to BOOTH when turned off', async () => {
  const navigate = vi.fn();
  stop = startSearchCategoryDefault(navigate);
  await searchIn3dModelsItem.setValue(false);
  await flush();

  expect(submit(renderHeader('hair')).boothHandled).toBe(true);
  expect(navigate).not.toHaveBeenCalled();
});

it('leaves an empty search and a search on a category page to BOOTH', async () => {
  const navigate = vi.fn();
  stop = startSearchCategoryDefault(navigate);
  await flush();

  expect(submit(renderHeader('  ')).boothHandled).toBe(true);

  window.history.replaceState(null, '', '/ja/browse/3D%E8%A1%A3%E8%A3%85');
  expect(submit(renderHeader('hair')).boothHandled).toBe(true);
  expect(navigate).not.toHaveBeenCalled();
});

it('stops intercepting once stopped', async () => {
  const navigate = vi.fn();
  stop = startSearchCategoryDefault(navigate);
  await flush();
  stop();

  expect(submit(renderHeader('hair')).boothHandled).toBe(true);
  expect(navigate).not.toHaveBeenCalled();
});
