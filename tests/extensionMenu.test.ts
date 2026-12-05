import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { fakeBrowser } from 'wxt/testing/fake-browser';
import { avatarCheckResultsItem, manualAvatarsItem, ngRulesItem, ownedItemsItem } from '@/src/storage/items';
import { addExcludedShop } from '@/src/storage/ngRules';
import { mountExtensionMenu } from '@/src/ui/extensionMenu';

const flush = async () => {
  for (let i = 0; i < 5; i++) await new Promise((resolve) => setTimeout(resolve, 0));
};

let unmount: () => void = () => {};

beforeEach(() => fakeBrowser.reset());
afterEach(() => {
  unmount();
  vi.unstubAllGlobals();
  document.body.innerHTML = '';
});

function menuShadow(): ShadowRoot {
  return document.querySelector('booth-plus-menu')!.shadowRoot!;
}

async function openMenu(): Promise<ShadowRoot> {
  const shadow = menuShadow();
  shadow.querySelector<HTMLButtonElement>('.toggle')!.click();
  await flush();
  return shadow;
}

it('floats when the header search box is absent', () => {
  unmount = mountExtensionMenu({ countExcluded: () => 0 });
  const host = document.querySelector('booth-plus-menu')!;
  expect(host.parentElement).toBe(document.body);
  expect(host.classList.contains('bp-floating')).toBe(true);
});

it('lists excluded shops and the page count, and removes a shop', async () => {
  await addExcludedShop('badshop', 'Bad Shop');
  unmount = mountExtensionMenu({ countExcluded: () => 3 });
  const shadow = await openMenu();

  expect(shadow.querySelector('.panel-summary')!.textContent).toContain('3');
  expect(shadow.querySelector('li a')!.textContent).toBe('Bad Shop');

  shadow.querySelector<HTMLButtonElement>('li .link-button')!.click();
  await flush();
  expect((await ngRulesItem.getValue()).shopSubdomains).toEqual([]);
});

it('adds valid keywords and rejects invalid regex while keeping the input', async () => {
  unmount = mountExtensionMenu({ countExcluded: () => 0 });
  const shadow = await openMenu();

  const submit = async (value: string) => {
    const input = shadow.querySelector<HTMLInputElement>('.keyword-form input')!;
    input.value = value;
    input.dispatchEvent(new Event('input'));
    shadow.querySelector<HTMLFormElement>('.keyword-form')!.requestSubmit();
    await flush();
  };

  await submit('/[/');
  expect(shadow.querySelector('.error')).not.toBeNull();
  expect(shadow.querySelector<HTMLInputElement>('.keyword-form input')!.value).toBe('/[/');

  await submit('AI生成');
  expect((await ngRulesItem.getValue()).keywords).toEqual(['AI生成']);
  expect(shadow.querySelector('.error')).toBeNull();
});

it('moves from floating into the search box once it is rendered', async () => {
  unmount = mountExtensionMenu({ countExcluded: () => 0 });
  const host = document.querySelector('booth-plus-menu')!;
  expect(host.classList.contains('bp-floating')).toBe(true);

  const searchBox = document.createElement('div');
  searchBox.className = 'item-search-box';
  document.body.prepend(searchBox);
  await new Promise((resolve) => requestAnimationFrame(() => resolve(undefined)));
  await flush();

  expect(host.parentElement).toBe(searchBox);
  expect(host.classList.contains('bp-floating')).toBe(false);
});

async function submitAvatar(shadow: ShadowRoot, value: string): Promise<void> {
  const input = shadow.querySelector<HTMLInputElement>('.avatar-form input')!;
  input.value = value;
  input.dispatchEvent(new Event('input'));
  shadow.querySelector<HTMLFormElement>('.avatar-form')!.requestSubmit();
  await flush();
}

it('lists detected avatars and adds, rejects and removes manual ones', async () => {
  await ownedItemsItem.setValue({ bought: [1], gift: [], free: [] });
  await avatarCheckResultsItem.setValue({ 1: { id: 1, name: 'Detected' } });
  const fetchMock = vi.fn(async (url: string) =>
    url.includes('/items/7770415.json')
      ? new Response(JSON.stringify({ id: 7770415, name: 'Plum' }))
      : new Response('', { status: 404 }),
  );
  vi.stubGlobal('fetch', fetchMock);
  unmount = mountExtensionMenu({ countExcluded: () => 0 });
  const shadow = await openMenu();
  expect(shadow.querySelector('.avatar-source')).not.toBeNull();

  await submitAvatar(shadow, 'not an item');
  expect(shadow.querySelector('.error')).not.toBeNull();

  await submitAvatar(shadow, 'https://komado.booth.pm/items/7770415');
  expect(await manualAvatarsItem.getValue()).toEqual([{ id: 7770415, name: 'Plum' }]);
  expect(shadow.querySelector('.error')).toBeNull();

  await submitAvatar(shadow, '999');
  expect(shadow.querySelector('.error')!.textContent).toBe('商品が見つかりませんでした');
  expect(shadow.querySelector<HTMLInputElement>('.avatar-form input')!.value).toBe('999');

  const avatarItems = [...shadow.querySelectorAll('.avatar-form ~ ul li')];
  expect(avatarItems.map((item) => item.querySelector('a')!.textContent)).toEqual(['Plum', 'Detected']);
  avatarItems[0]!.querySelector<HTMLButtonElement>('.link-button')!.click();
  await flush();
  expect(await manualAvatarsItem.getValue()).toEqual([]);
});
