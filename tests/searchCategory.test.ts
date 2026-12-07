import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { fakeBrowser } from 'wxt/testing/fake-browser';
import { startSearchCategory } from '@/src/features/searchCategory';
import { categorySearchUrl, initialCategory } from '@/src/features/searchCategory/categories';
import { searchIn3dModelsItem } from '@/src/storage/items';

const flush = async () => {
  for (let i = 0; i < 5; i++) await new Promise((resolve) => setTimeout(resolve, 0));
};

const THREE_D_MODELS_PATH = '/ja/browse/3D%E3%83%A2%E3%83%87%E3%83%AB';
const THREE_D_CLOTHING_PATH = '/ja/browse/3D%E8%A1%A3%E8%A3%85';

// Header search markup as observed on 2026-12-05, trimmed to what the feature uses.
function renderHeader(): void {
  document.body.innerHTML = `
    <div class="item-search-box">
      <form class="item-search" action="https://booth.pm/ja/items" method="get">
        <input type="text" autocomplete="off">
        <button type="submit" aria-label="search"></button>
      </form>
    </div>`;
}

// Stands in for BOOTH's React handler, which prevents the native submit and navigates itself.
function submit(query: string): { boothHandled: boolean } {
  const form = document.querySelector('form')!;
  form.querySelector('input')!.value = query;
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

function pickerRoot(): ShadowRoot | null {
  return document.querySelector('booth-plus-search-category')?.shadowRoot ?? null;
}

function choose(label: string): void {
  const root = pickerRoot()!;
  root.querySelector<HTMLButtonElement>('.pill')!.click();
  [...root.querySelectorAll<HTMLButtonElement>('[role="menuitemradio"]')]
    .find((option) => option.textContent === label)!
    .click();
}

let stop: () => void = () => {};

beforeEach(() => {
  fakeBrowser.reset();
  window.history.replaceState(null, '', '/ja');
  renderHeader();
});
afterEach(() => {
  stop();
  document.body.innerHTML = '';
});

it('builds category searches in the page language, and BOOTH\'s own search for all categories', () => {
  expect(categorySearchUrl('髪 ヘア', '3Dモデル', '/ja')).toBe(`https://booth.pm${THREE_D_MODELS_PATH}?q=%E9%AB%AA+%E3%83%98%E3%82%A2`);
  expect(categorySearchUrl('hair', '3Dモデル', '/en/items/1')).toBe('https://booth.pm/en/browse/3D%E3%83%A2%E3%83%87%E3%83%AB?q=hair');
  expect(categorySearchUrl('髪 ヘア', null, '/ja/browse/x')).toBe('https://booth.pm/ja/search/%E9%AB%AA%20%E3%83%98%E3%82%A2');
});

it('starts on the browsed category, on all categories on unnarrowed results, and on 3D models elsewhere', () => {
  expect(initialCategory(THREE_D_CLOTHING_PATH)).toBe('3D衣装');
  expect(initialCategory('/ja/search/hair')).toBeNull();
  expect(initialCategory('/ja/items')).toBeNull();
  expect(initialCategory('/ja')).toBe('3Dモデル');
  expect(initialCategory('/ja/items/123')).toBe('3Dモデル');
});

it('lists clearing the category, the whole 3D model category and its children, and nothing else', async () => {
  stop = startSearchCategory(vi.fn());
  await flush();

  const root = pickerRoot()!;
  expect(root.querySelector('.pill')!.textContent).toBe('3Dモデル');
  const labels = [...root.querySelectorAll('[role="menuitemradio"]')].map((element) => element.textContent);
  expect(labels).toHaveLength(14);
  expect(labels.slice(0, 4)).toEqual(['解除', '3Dモデル全体', '3Dキャラクター', '3D衣装']);
  expect(labels.at(-1)).toBe('3Dモデル（その他）');
  expect(root.querySelector('[aria-checked="true"]')!.textContent).toBe('3Dモデル全体');
});

it('sends a header search to the 3D model category by default, instead of BOOTH', async () => {
  const navigate = vi.fn();
  stop = startSearchCategory(navigate);
  await flush();

  expect(submit(' hair ').boothHandled).toBe(false);
  expect(navigate).toHaveBeenCalledWith(`https://booth.pm${THREE_D_MODELS_PATH}?q=hair`);
});

it('searches the chosen category', async () => {
  const navigate = vi.fn();
  stop = startSearchCategory(navigate);
  await flush();
  choose('3D衣装');

  expect(pickerRoot()!.querySelector('.pill')!.textContent).toBe('3D衣装');
  expect(submit('hair').boothHandled).toBe(false);
  expect(navigate).toHaveBeenCalledWith(`https://booth.pm${THREE_D_CLOTHING_PATH}?q=hair`);
});

it('leaves an all-category search to BOOTH, except on a category page where BOOTH would keep the category', async () => {
  const navigate = vi.fn();
  stop = startSearchCategory(navigate);
  await flush();
  choose('解除');
  expect(pickerRoot()!.querySelector('.pill')!.textContent).toBe('すべてのカテゴリ');
  expect(submit('hair').boothHandled).toBe(true);

  window.history.replaceState(null, '', THREE_D_CLOTHING_PATH);
  expect(submit('hair').boothHandled).toBe(false);
  expect(navigate).toHaveBeenCalledWith('https://booth.pm/ja/search/hair');
});

it('follows the chosen category on an empty search too', async () => {
  const navigate = vi.fn();
  stop = startSearchCategory(navigate);
  await flush();

  expect(submit('  ').boothHandled).toBe(false);
  expect(navigate).toHaveBeenLastCalledWith(`https://booth.pm${THREE_D_MODELS_PATH}`);

  choose('解除');
  expect(submit('').boothHandled).toBe(true);
  window.history.replaceState(null, '', THREE_D_CLOTHING_PATH);
  expect(submit('').boothHandled).toBe(false);
  expect(navigate).toHaveBeenLastCalledWith('https://booth.pm/ja/items');
});

it('adds no picker and leaves the search to BOOTH when turned off', async () => {
  const navigate = vi.fn();
  stop = startSearchCategory(navigate);
  await flush();
  await searchIn3dModelsItem.setValue(false);
  await flush();

  expect(pickerRoot()).toBeNull();
  expect(submit('hair').boothHandled).toBe(true);
  expect(navigate).not.toHaveBeenCalled();
});

it('puts the picker back when BOOTH re-renders the search form', async () => {
  stop = startSearchCategory(vi.fn());
  await flush();
  renderHeader();
  await flush();
  await new Promise((resolve) => requestAnimationFrame(resolve));

  expect(document.querySelector('form booth-plus-search-category')).not.toBeNull();
});

it('removes the picker and stops intercepting once stopped', async () => {
  const navigate = vi.fn();
  stop = startSearchCategory(navigate);
  await flush();
  stop();

  expect(pickerRoot()).toBeNull();
  expect(submit('hair').boothHandled).toBe(true);
  expect(navigate).not.toHaveBeenCalled();
});

it('moves through the options with the keyboard, wrapping at both ends', async () => {
  stop = startSearchCategory(vi.fn());
  await flush();
  const root = pickerRoot()!;
  const menu = root.querySelector<HTMLElement>('[role="menu"]')!;
  const press = (key: string) => menu.dispatchEvent(new KeyboardEvent('keydown', { key, cancelable: true }));
  const focused = () => root.activeElement!.textContent;

  root.querySelector<HTMLButtonElement>('.pill')!.click();
  // Opening focuses the chosen option.
  expect(focused()).toBe('3Dモデル全体');

  press('ArrowUp');
  expect(focused()).toBe('解除');
  press('ArrowUp');
  expect(focused()).toBe('3Dモデル（その他）');
  press('ArrowDown');
  expect(focused()).toBe('解除');
  press('End');
  expect(focused()).toBe('3Dモデル（その他）');
  press('Home');
  expect(focused()).toBe('解除');
});

it('closes the menu with Escape back on the pill, with Tab, and with a click elsewhere', async () => {
  stop = startSearchCategory(vi.fn());
  await flush();
  const root = pickerRoot()!;
  const pill = root.querySelector<HTMLButtonElement>('.pill')!;
  const menu = root.querySelector<HTMLElement>('[role="menu"]')!;
  const press = (key: string) => menu.dispatchEvent(new KeyboardEvent('keydown', { key, cancelable: true }));

  pill.click();
  press('Escape');
  expect(menu.hidden).toBe(true);
  expect(pill.getAttribute('aria-expanded')).toBe('false');
  expect(root.activeElement).toBe(pill);

  pill.click();
  press('Tab');
  expect(menu.hidden).toBe(true);

  pill.click();
  document.body.click();
  expect(menu.hidden).toBe(true);
  // Nothing was chosen along the way.
  expect(pill.textContent).toBe('3Dモデル');
});
