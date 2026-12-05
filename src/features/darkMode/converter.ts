import { darkStylesheetCacheItem, type DarkStylesheetCache } from '@/src/storage/items';
import { generateDarkCssFromText, paletteFromComputedStyle } from './darkStylesheet';

// Bump when the generated CSS changes, so stylesheets converted by an older version are redone.
export const DARK_CSS_GENERATOR_VERSION = 5;
// BOOTH serves a few bundles per page; old ones pile up as BOOTH deploys new hashes.
const MAX_CACHED_STYLESHEETS = 10;
const STYLESHEET_LINK = 'link[rel~="stylesheet"][href]';
const ENABLED_MEDIA = 'all';
const DISABLED_MEDIA = 'not all';

export interface StylesheetConverterOptions {
  fetchText: (url: string) => Promise<string>;
  now?: () => number;
}

export interface StylesheetConverter {
  // Turns the dark overrides on or off; converting starts the first time they are turned on.
  setEnabled(enabled: boolean): void;
  dispose(): void;
}

// Elements are told apart by tag name, not instanceof: Firefox gives content scripts wrapped page
// nodes, and only the stylesheets found by querySelectorAll were converted there (2026-12-05).
function isElement(node: Node): node is Element {
  return node.nodeType === Node.ELEMENT_NODE;
}

function isStyleElement(node: Node): node is HTMLStyleElement {
  return isElement(node) && node.localName === 'style';
}

function isStylesheetLink(node: Node): node is HTMLLinkElement {
  return (
    isElement(node) &&
    node.localName === 'link' &&
    (node as HTMLLinkElement).relList.contains('stylesheet') &&
    (node as HTMLLinkElement).href !== ''
  );
}

/** Resolves once the stylesheet has loaded or failed; either way the page's styles are settled. */
function whenLoaded(link: HTMLLinkElement): Promise<void> {
  if (link.sheet) return Promise.resolve();
  return new Promise((resolve) => {
    link.addEventListener('load', () => resolve(), { once: true });
    link.addEventListener('error', () => resolve(), { once: true });
  });
}

function prune(sheets: DarkStylesheetCache['sheets']): DarkStylesheetCache['sheets'] {
  const newest = Object.entries(sheets)
    .sort(([, first], [, second]) => second.savedAt - first.savedAt)
    .slice(0, MAX_CACHED_STYLESHEETS);
  return Object.fromEntries(newest);
}

/** The text a <style> was written with, or its rules where a script inserted them without text. */
function sourceOf(element: HTMLStyleElement): string {
  const text = element.textContent ?? '';
  if (text.trim() !== '' || !element.sheet) return text;
  return Array.from(element.sheet.cssRules, (rule) => rule.cssText).join('\n');
}

/**
 * Keeps one <style> of dark color overrides generated from the page's own stylesheets, placed
 * after them so equal selectors resolve to the dark colors.
 */
export function createStylesheetConverter(options: StylesheetConverterOptions): StylesheetConverter {
  const now = options.now ?? Date.now;
  const root = document.documentElement;
  const style = document.createElement('style');
  style.media = DISABLED_MEDIA;
  const linkCss = new Map<string, string>();
  // Keyed by source text: BOOTH renders the same <style> inside every item card.
  const inlineCss = new Map<string, string>();
  // URLs already handled, being converted or failed, so each is fetched at most once per page.
  const attempted = new Set<string>();
  let converting = false;
  let disposed = false;

  function keepLast(): void {
    // Last in the document, so it follows the <style> elements BOOTH renders inside item cards too.
    // Before the parser creates <body> (or <head>) at document_start, a parent that exists will do.
    const parent = document.body ?? document.head ?? root;
    if (parent.lastElementChild !== style) parent.append(style);
  }

  function render(): void {
    const css = [...linkCss.values(), ...inlineCss.values()].join('\n');
    if (style.textContent !== css) style.textContent = css;
    // The <style> is created at document_start, ahead of <head>; where BOOTH's stylesheets were all
    // parsed before converting began, nothing else would move it after them.
    keepLast();
  }

  async function saveToCache(url: string, css: string): Promise<void> {
    const cache = await darkStylesheetCacheItem.getValue();
    const sheets = cache.generatorVersion === DARK_CSS_GENERATOR_VERSION ? cache.sheets : {};
    await darkStylesheetCacheItem.setValue({
      generatorVersion: DARK_CSS_GENERATOR_VERSION,
      sheets: prune({ ...sheets, [url]: { css, savedAt: now() } }),
    });
  }

  // Conversions saved on earlier visits. They are used only for stylesheets this page links to:
  // another page's bundle can style the same class names differently.
  const cached = darkStylesheetCacheItem
    .getValue()
    .then((cache) => (cache.generatorVersion === DARK_CSS_GENERATOR_VERSION ? cache.sheets : {}));

  async function convertLink(link: HTMLLinkElement): Promise<void> {
    const url = link.href;
    if (attempted.has(url)) return;
    attempted.add(url);
    // BOOTH's stylesheets block rendering until loaded, so a saved conversion applied here is in
    // place before the first paint.
    const saved = (await cached)[url];
    if (saved) {
      linkCss.set(url, saved.css);
      render();
      return;
    }
    try {
      // charcoal's palette is read from computed style, so every stylesheet must have applied.
      await Promise.all([...document.querySelectorAll<HTMLLinkElement>(STYLESHEET_LINK)].map(whenLoaded));
      const text = await options.fetchText(url);
      if (disposed) return;
      const css = generateDarkCssFromText(text, paletteFromComputedStyle(getComputedStyle(root)));
      linkCss.set(url, css);
      render();
      await saveToCache(url, css);
    } catch {
      // A stylesheet that cannot be fetched keeps its light colors; the rest of the page is still dark.
    }
  }

  function convertInline(element: HTMLStyleElement): void {
    if (element === style || !element.sheet) return;
    const source = sourceOf(element);
    // The parser can insert a <style> before its text; it is converted again once the text arrives.
    if (source.trim() === '' || inlineCss.has(source)) return;
    // Parsed into a sheet of our own, as linked stylesheets are, so nothing depends on reading the
    // page's CSSOM objects from the content script.
    inlineCss.set(source, generateDarkCssFromText(source, paletteFromComputedStyle(getComputedStyle(root))));
    render();
  }

  function convertAll(): void {
    document.querySelectorAll<HTMLLinkElement>(STYLESHEET_LINK).forEach((link) => void convertLink(link));
    document.querySelectorAll('style').forEach(convertInline);
  }

  function convertWithin(node: Node): void {
    if (node === style) return;
    const parent = node.parentNode;
    if (node.nodeType === Node.TEXT_NODE && parent && isStyleElement(parent)) convertInline(parent);
    else if (isStylesheetLink(node)) void convertLink(node);
    else if (isStyleElement(node)) convertInline(node);
    else if (isElement(node) && node.firstElementChild) {
      // An item card arrives as one subtree with its <style> inside.
      node.querySelectorAll<HTMLLinkElement>(STYLESHEET_LINK).forEach((link) => void convertLink(link));
      node.querySelectorAll('style').forEach(convertInline);
    }
  }

  // The whole document is watched: stylesheets show up in <head> and inside item cards alike.
  const observer = new MutationObserver((records) => {
    for (const record of records) record.addedNodes.forEach(convertWithin);
    keepLast();
  });

  function startConverting(): void {
    converting = true;
    keepLast();
    convertAll();
    observer.observe(root, { childList: true, subtree: true });
    // One more pass once parsing is done, in case a stylesheet slipped past the observer.
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', convertAll, { once: true });
  }

  keepLast();

  return {
    setEnabled(enabled) {
      style.media = enabled ? ENABLED_MEDIA : DISABLED_MEDIA;
      if (enabled && !converting) startConverting();
    },
    dispose() {
      disposed = true;
      observer.disconnect();
      style.remove();
    },
  };
}
