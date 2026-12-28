import { afterEach, beforeEach, expect, it } from 'vitest';
import { fakeBrowser } from 'wxt/testing/fake-browser';
import { settingsItem } from '@/src/storage/items';
import { updateSettings } from '@/src/storage/settings';
import { mountExtensionMenu } from '@/src/ui/extensionMenu';

const flush = async () => {
  for (let i = 0; i < 8; i++) await new Promise((resolve) => setTimeout(resolve, 0));
};

let unmount: () => void = () => {};
const section = () => document.querySelector('booth-plus-menu')!.shadowRoot!.querySelector('.wish-count')!;
const toggleMenu = async () => {
  document.querySelector('booth-plus-menu')!.shadowRoot!.querySelector<HTMLButtonElement>('.toggle')!.click();
  await flush();
};
const setFilter = async (checked: boolean) => {
  const input = section().querySelector<HTMLInputElement>('input[type="checkbox"]')!;
  input.checked = checked;
  input.dispatchEvent(new Event('change'));
  await flush();
};
const numberInput = () => section().querySelector<HTMLInputElement>('.threshold-form input')!;
const enterNumber = async (text: string) => {
  numberInput().value = text;
  numberInput().dispatchEvent(new Event('input'));
  numberInput().dispatchEvent(new Event('change'));
  await flush();
};
const suggestion = () => section().querySelector('.suggestion');
const suggestionButton = (label: string) =>
  [...suggestion()!.querySelectorAll('button')].find((button) => button.textContent === label)!;

beforeEach(async () => {
  fakeBrowser.reset();
  unmount = mountExtensionMenu({ countExcluded: () => 0 });
  await toggleMenu();
});
afterEach(() => {
  unmount();
  document.body.innerHTML = '';
});

it('saves a whole number, also in full-width digits, while the filter is off', async () => {
  await enterNumber('１２');
  expect(await settingsItem.getValue()).toMatchObject({ wishCountThreshold: 12, hideLowWishItems: false });
  expect(numberInput().value).toBe('12');
});

it('rejects other text, keeps the saved number and does not turn on with it', async () => {
  await enterNumber('10');
  for (const text of ['', '-1', '1.5']) {
    await enterNumber(text);
    expect(section().querySelector('.error')?.textContent).toBe('0 以上の整数を入力してください');
    expect((await settingsItem.getValue()).wishCountThreshold).toBe(10);
  }
  await setFilter(true);
  expect((await settingsItem.getValue()).hideLowWishItems).toBe(false);
  expect(section().querySelector<HTMLInputElement>('input[type="checkbox"]')!.checked).toBe(false);

  await enterNumber('10');
  expect(section().querySelector('.error')).toBeNull();
});

it('suggests nothing the first time when infinite scroll is on, nor later when it is off', async () => {
  await setFilter(true);
  expect(suggestion()).toBeNull();
  await setFilter(false);
  await updateSettings(() => ({ infiniteScroll: false }));
  await setFilter(true);
  expect(suggestion()).toBeNull();
});

it('turns infinite scroll on when the suggestion is accepted', async () => {
  await updateSettings(() => ({ infiniteScroll: false }));
  await setFilter(true);
  expect((await settingsItem.getValue()).hideLowWishItems).toBe(true);
  suggestionButton('無限スクロールをオンにする').click();
  await flush();
  expect(suggestion()).toBeNull();
  expect(await settingsItem.getValue()).toMatchObject({ hideLowWishItems: true, infiniteScroll: true });
});

it.each([
  ['declining', async () => suggestionButton('今はしない').click()],
  [
    'closing the menu',
    async () => {
      await toggleMenu();
      await toggleMenu();
    },
  ],
])('keeps only the filter on after %s, and never suggests again', async (_name, dismiss) => {
  await updateSettings(() => ({ infiniteScroll: false }));
  await setFilter(true);
  expect(suggestion()).not.toBeNull();
  await dismiss();
  await flush();
  expect(suggestion()).toBeNull();
  expect(await settingsItem.getValue()).toMatchObject({ hideLowWishItems: true, infiniteScroll: false });

  await setFilter(false);
  await setFilter(true);
  expect(suggestion()).toBeNull();
});
