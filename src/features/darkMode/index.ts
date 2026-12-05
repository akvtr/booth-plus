import { themeItem, type Theme } from '@/src/storage/items';
import { createStylesheetConverter, type StylesheetConverterOptions } from './converter';
import './darkMode.css';

export const DARK_CLASS = 'bp-dark';
const DARK_SCHEME_QUERY = '(prefers-color-scheme: dark)';

function isDark(theme: Theme, systemPrefersDark: boolean): boolean {
  return theme === 'dark' || (theme === 'system' && systemPrefersDark);
}

const fetchStylesheetText = async (url: string): Promise<string> => {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Failed to fetch ${url}: HTTP ${response.status}`);
  return response.text();
};

/**
 * Darkens BOOTH's pages according to the chosen theme, following OS changes in 'system' mode.
 * BOOTH's own colors are overridden by stylesheets generated from its CSS (no page-wide filter,
 * which made scrolling slow); `bp-dark` on <html> switches the extension's own colors.
 * Returns a function that stops and restores the original colors.
 */
export function startDarkMode(options: Partial<StylesheetConverterOptions> = {}): () => void {
  const root = document.documentElement;
  const systemScheme = window.matchMedia(DARK_SCHEME_QUERY);
  const converter = createStylesheetConverter({ fetchText: fetchStylesheetText, ...options });
  let theme: Theme | null = null;

  function apply(): void {
    if (theme === null) return;
    const dark = isDark(theme, systemScheme.matches);
    root.classList.toggle(DARK_CLASS, dark);
    converter.setEnabled(dark);
  }

  void themeItem.getValue().then((stored) => {
    // A change seen by the watcher first is newer than this read.
    theme ??= stored;
    apply();
  });
  const unwatchTheme = themeItem.watch((next) => {
    theme = next;
    apply();
  });
  systemScheme.addEventListener('change', apply);

  return () => {
    unwatchTheme();
    systemScheme.removeEventListener('change', apply);
    converter.dispose();
    root.classList.remove(DARK_CLASS);
  };
}
