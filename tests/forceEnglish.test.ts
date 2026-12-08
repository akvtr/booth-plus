import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { fakeBrowser } from 'wxt/testing/fake-browser';

// MESSAGES is chosen once per page, so each test loads fresh modules.
async function loadModules() {
  vi.resetModules();
  const [forceEnglish, messages, items] = await Promise.all([
    import('@/src/features/forceEnglish'),
    import('@/src/ui/messages'),
    import('@/src/storage/items'),
  ]);
  return { ...forceEnglish, messages, ...items };
}

beforeEach(() => fakeBrowser.reset());
afterEach(() => document.documentElement.removeAttribute('lang'));

it('shows Booth Plus in English on an English page by default', async () => {
  document.documentElement.lang = 'en';
  const { applyMessageLanguage, messages } = await loadModules();
  await applyMessageLanguage(document);
  expect(messages.MESSAGES.excludeShop).toBe('Exclude this shop');
  expect(messages.MESSAGES.formatPrice(1500)).toBe('1,500 JPY');
  expect(messages.MESSAGES.categoryName('3D衣装')).toBe('3D Clothing');
});

it('keeps Japanese on a Japanese page', async () => {
  document.documentElement.lang = 'ja';
  const { applyMessageLanguage, messages } = await loadModules();
  await applyMessageLanguage(document);
  expect(messages.MESSAGES.excludeShop).toBe('このショップを除外');
});

it('keeps Japanese on an English page while the setting is off', async () => {
  document.documentElement.lang = 'en';
  const { applyMessageLanguage, messages, forceEnglishItem } = await loadModules();
  await forceEnglishItem.setValue(false);
  await applyMessageLanguage(document);
  expect(messages.MESSAGES.excludeShop).toBe('このショップを除外');
});
