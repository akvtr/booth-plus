import { afterEach, beforeEach, expect, it } from 'vitest';
import { fakeBrowser } from 'wxt/testing/fake-browser';
import { mountShopPageExclusion } from '@/src/features/shopPageExclusion';
import { ngRulesItem, shopDisplayNamesItem } from '@/src/storage/items';

const flush = async () => {
  for (let i = 0; i < 5; i++) await new Promise((resolve) => setTimeout(resolve, 0));
};

let unmount: () => void = () => {};

beforeEach(() => {
  fakeBrowser.reset();
  document.body.innerHTML = `
    <div class="shop-head"><h1><div class="shop-name">Nine Gates</div></h1>
      <div class="shop-global-nav__follow-button"><div><button>Follow</button></div></div>
    </div>`;
});
afterEach(() => {
  unmount();
  document.body.innerHTML = '';
});

function toggleButton(): HTMLButtonElement {
  return document.querySelector('booth-plus-shop-exclusion')!.shadowRoot!.querySelector('button')!;
}

it('sits right after the follow button and toggles exclusion', async () => {
  unmount = mountShopPageExclusion('yamirin');
  await flush();
  const host = document.querySelector('booth-plus-shop-exclusion')!;
  expect(host.previousElementSibling?.textContent).toBe('Follow');
  expect(toggleButton().getAttribute('aria-pressed')).toBe('false');

  toggleButton().click();
  await flush();
  expect((await ngRulesItem.getValue()).shopSubdomains).toEqual(['yamirin']);
  expect(await shopDisplayNamesItem.getValue()).toEqual({ yamirin: 'Nine Gates' });
  expect(toggleButton().getAttribute('aria-pressed')).toBe('true');

  toggleButton().click();
  await flush();
  expect((await ngRulesItem.getValue()).shopSubdomains).toEqual([]);
  expect(toggleButton().getAttribute('aria-pressed')).toBe('false');
});

it('mounts once the follow button appears later', async () => {
  document.body.innerHTML = '<div class="shop-global-nav__follow-button"></div>';
  unmount = mountShopPageExclusion('yamirin');
  expect(document.querySelector('booth-plus-shop-exclusion')).toBeNull();

  document.querySelector('.shop-global-nav__follow-button')!.innerHTML = '<button>Follow</button>';
  await flush();
  expect(document.querySelector('booth-plus-shop-exclusion')).not.toBeNull();
});
