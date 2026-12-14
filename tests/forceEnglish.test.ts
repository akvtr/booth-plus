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

it('translates the leftovers of English BOOTH and leaves other text alone', async () => {
  const { translateLeftover } = await import('@/src/features/forceEnglish/translations');
  expect(translateLeftover('  匿名配送について ')).toBe('  About Anonymous Shipping ');
  expect(translateLeftover('Results 241,034 件')).toBe('Results 241,034');
  expect(translateLeftover('3D Modelsの注目商品')).toBe('Featured in 3D Models');
  expect(translateLeftover('VRChatに関する人気の同人グッズ241,034点を通販できる! - BOOTH')).toBe(
    '241,034 popular items for VRChat - BOOTH',
  );
  expect(translateLeftover('$1に関する人気の同人グッズ5点を通販できる! - BOOTH')).toBe('5 popular items for $1 - BOOTH');
  // Seller text and already English text.
  expect(translateLeftover('春の注目商品')).toBeNull();
  expect(translateLeftover('オリジナル3Dモデル「しなの」')).toBeNull();
  expect(translateLeftover('About Anonymous Shipping')).toBeNull();
});

it('translates the page and text added later, including placeholders', async () => {
  const { startLeftoverTranslation } = await loadModules();
  document.body.innerHTML = `
    <b id="count">Results 12 件</b>
    <input id="keywords" placeholder="OR検索したいキーワード">
    <p id="seller">衣装</p>`;
  const stop = startLeftoverTranslation(document);
  try {
    expect(document.getElementById('count')!.textContent).toBe('Results 12');
    expect(document.getElementById('keywords')!.getAttribute('placeholder')).toBe('Keywords for an OR search');
    expect(document.getElementById('seller')!.textContent).toBe('衣装');

    const footer = document.createElement('a');
    footer.textContent = '外部送信規律について';
    document.body.append(footer);
    // React rewriting a text node in place.
    document.getElementById('count')!.firstChild!.nodeValue = 'Results 13 件';
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(footer.textContent).toBe('About External Data Transmission');
    expect(document.getElementById('count')!.textContent).toBe('Results 13');
  } finally {
    stop();
    document.body.innerHTML = '';
  }
});
