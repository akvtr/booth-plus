import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { fakeBrowser } from 'wxt/testing/fake-browser';
import { DARK_CLASS, startDarkMode } from '@/src/features/darkMode';
import { DARK_CSS_GENERATOR_VERSION } from '@/src/features/darkMode/converter';
import { darkStylesheetCacheItem, themeItem } from '@/src/storage/items';

const flush = async () => {
  for (let i = 0; i < 5; i++) await new Promise((resolve) => setTimeout(resolve, 0));
};

// A controllable stand-in for the OS color scheme.
function stubSystemScheme(prefersDark: boolean) {
  const listeners = new Set<() => void>();
  const query = {
    matches: prefersDark,
    addEventListener: (_type: string, listener: () => void) => listeners.add(listener),
    removeEventListener: (_type: string, listener: () => void) => listeners.delete(listener),
  };
  vi.stubGlobal('matchMedia', () => query);
  return {
    change(next: boolean) {
      query.matches = next;
      listeners.forEach((listener) => listener());
    },
  };
}

const isDark = () => document.documentElement.classList.contains(DARK_CLASS);

let stop: () => void = () => {};

beforeEach(() => fakeBrowser.reset());
afterEach(() => {
  stop();
  vi.unstubAllGlobals();
});

it('follows the OS color scheme by default', async () => {
  const system = stubSystemScheme(true);
  stop = startDarkMode();
  await flush();
  expect(isDark()).toBe(true);

  system.change(false);
  expect(isDark()).toBe(false);
});

it('applies a fixed theme regardless of the OS and reacts to changes', async () => {
  stubSystemScheme(true);
  await themeItem.setValue('light');
  stop = startDarkMode();
  await flush();
  expect(isDark()).toBe(false);

  await themeItem.setValue('dark');
  await flush();
  expect(isDark()).toBe(true);
});

it('restores the original colors when stopped', async () => {
  stubSystemScheme(false);
  await themeItem.setValue('dark');
  stop = startDarkMode();
  await flush();
  stop();
  expect(isDark()).toBe(false);
});

const LINKED_CSS = '.card { background-color: #fff }';
const LINKED_URL = 'https://s.booth.test/assets/application-abc123.css';

function addStylesheetLink(url = LINKED_URL): HTMLLinkElement {
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = url;
  // happy-dom does not load stylesheets; make this one look loaded, as a browser's would.
  Object.defineProperty(link, 'sheet', { value: new CSSStyleSheet() });
  document.head.append(link);
  return link;
}

const darkStyle = () =>
  [...document.querySelectorAll('style')].find((style) => style.textContent?.includes('rgb(31 31 31)'));

function resetDocument(): void {
  document.head.replaceChildren();
  document.body.replaceChildren();
}

it('overrides the colors of linked stylesheets after them, only while dark', async () => {
  resetDocument();
  stubSystemScheme(false);
  await themeItem.setValue('dark');
  const fetchText = vi.fn(async () => LINKED_CSS);
  addStylesheetLink();
  stop = startDarkMode({ fetchText });
  await flush();

  expect(fetchText).toHaveBeenCalledWith(LINKED_URL);
  const style = darkStyle()!;
  expect(style.textContent).toBe('.card { background-color: rgb(31 31 31) }');
  expect(document.body.lastElementChild).toBe(style);
  expect(style.media).toBe('all');

  await themeItem.setValue('light');
  await flush();
  expect(style.media).toBe('not all');
});

it('converts stylesheets added later and stays after them', async () => {
  resetDocument();
  stubSystemScheme(false);
  await themeItem.setValue('dark');
  const fetchText = vi.fn(async (url: string) => (url === LINKED_URL ? LINKED_CSS : '.later { color: #000 }'));
  stop = startDarkMode({ fetchText });
  await flush();

  addStylesheetLink();
  const inline = document.createElement('style');
  inline.textContent = '.inline { border-color: #fff }';
  document.head.append(inline);
  await flush();

  const style = darkStyle()!;
  expect(style.textContent).toContain('.card { background-color: rgb(31 31 31) }');
  expect(style.textContent).toContain('.inline { border-color: rgb(31 31 31) }');
  expect(document.body.lastElementChild).toBe(style);
});

it('saves conversions and reuses them for the stylesheets a page links to', async () => {
  resetDocument();
  stubSystemScheme(false);
  await themeItem.setValue('dark');
  const fetchText = vi.fn(async () => LINKED_CSS);
  addStylesheetLink();
  stop = startDarkMode({ fetchText });
  await flush();
  stop();
  expect(Object.keys((await darkStylesheetCacheItem.getValue()).sheets)).toEqual([LINKED_URL]);

  resetDocument();
  addStylesheetLink();
  stop = startDarkMode({ fetchText });
  await flush();
  expect(fetchText).toHaveBeenCalledTimes(1);
  expect(darkStyle()?.textContent).toBe('.card { background-color: rgb(31 31 31) }');
});

it('ignores saved conversions of stylesheets the page does not link to, or from another generator', async () => {
  resetDocument();
  stubSystemScheme(false);
  await themeItem.setValue('dark');
  await darkStylesheetCacheItem.setValue({
    generatorVersion: DARK_CSS_GENERATOR_VERSION,
    sheets: { 'https://s.booth.test/assets/shop-page.css': { css: '.shop { color: red }', savedAt: 1 } },
  });
  stop = startDarkMode({ fetchText: vi.fn(async () => '') });
  await flush();
  expect(document.querySelector('style')?.textContent ?? '').not.toContain('.shop');
  stop();

  await darkStylesheetCacheItem.setValue({
    generatorVersion: DARK_CSS_GENERATOR_VERSION - 1,
    sheets: { [LINKED_URL]: { css: '.stale { color: red }', savedAt: 1 } },
  });
  const fetchText = vi.fn(async () => LINKED_CSS);
  addStylesheetLink();
  stop = startDarkMode({ fetchText });
  await flush();
  expect(fetchText).toHaveBeenCalledTimes(1);
  expect(darkStyle()?.textContent).not.toContain('.stale');
});

it('moves its overrides after stylesheets that were all parsed before it started converting', async () => {
  // At document_start the root has no <head> yet, so the overrides start out ahead of it.
  const head = document.head;
  head.replaceChildren();
  document.documentElement.replaceChildren();
  stubSystemScheme(false);
  await themeItem.setValue('dark');
  stop = startDarkMode({ fetchText: vi.fn(async () => LINKED_CSS) });
  document.documentElement.append(head, document.createElement('body'));
  addStylesheetLink();
  await flush();

  const style = darkStyle()!;
  expect(style.parentElement).toBe(document.body);
  expect(document.body.lastElementChild).toBe(style);
});

it('converts the <style> BOOTH renders inside every item card once, and stays after them', async () => {
  resetDocument();
  stubSystemScheme(false);
  await themeItem.setValue('dark');
  stop = startDarkMode({ fetchText: vi.fn(async () => '') });
  await flush();

  const cardStyle = '.item-card__shop-name-anchor { color: #171d26 }';
  for (let index = 0; index < 3; index++) {
    const card = document.createElement('div');
    card.innerHTML = `<style>${cardStyle}</style><a class="item-card__shop-name-anchor">Shop</a>`;
    document.body.append(card);
  }
  await flush();

  const style = darkStyle() ?? [...document.querySelectorAll('style')].find((element) => element.media === 'all')!;
  expect(style.textContent!.match(/item-card__shop-name-anchor/g)).toHaveLength(1);
  expect(document.body.lastElementChild).toBe(style);
});

it('converts a <style> whose text arrives after the element, as the parser inserts it', async () => {
  resetDocument();
  stubSystemScheme(false);
  await themeItem.setValue('dark');
  stop = startDarkMode({ fetchText: vi.fn(async () => '') });
  await flush();

  const parsed = document.createElement('style');
  document.head.append(parsed);
  await flush();
  parsed.append(document.createTextNode('.market_top-headings .subtitle { background-color: #fff }'));
  await flush();

  const style = [...document.querySelectorAll('style')].find((element) => element.media === 'all')!;
  expect(style.textContent).toContain('.market_top-headings .subtitle { background-color: rgb(31 31 31) }');
});
