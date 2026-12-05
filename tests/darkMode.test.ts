import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { fakeBrowser } from 'wxt/testing/fake-browser';
import { DARK_CLASS, startDarkMode } from '@/src/features/darkMode';
import { themeItem } from '@/src/storage/items';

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
