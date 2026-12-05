import { themeItem, type Theme } from '@/src/storage/items';
import './darkMode.css';

export const DARK_CLASS = 'bp-dark';
const DARK_SCHEME_QUERY = '(prefers-color-scheme: dark)';

function isDark(theme: Theme, systemPrefersDark: boolean): boolean {
  return theme === 'dark' || (theme === 'system' && systemPrefersDark);
}

/**
 * Darkens BOOTH's pages according to the chosen theme, following OS changes in 'system' mode.
 * Returns a function that stops and restores the original colors.
 */
export function startDarkMode(): () => void {
  const root = document.documentElement;
  const systemScheme = window.matchMedia(DARK_SCHEME_QUERY);
  let theme: Theme | null = null;

  function apply(): void {
    if (theme === null) return;
    root.classList.toggle(DARK_CLASS, isDark(theme, systemScheme.matches));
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
    root.classList.remove(DARK_CLASS);
  };
}
