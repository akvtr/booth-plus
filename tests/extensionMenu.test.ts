import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { fakeBrowser } from 'wxt/testing/fake-browser';
import {
  avatarDisplayNamesItem,
  avatarOrderItem,
  detectedAvatarsItem,
  manualAvatarsItem,
  ngRulesItem,
  searchIn3dModelsItem,
  settingsItem,
  showFeaturedLinksItem,
  showRecentlyViewedItem,
  themeItem,
} from '@/src/storage/items';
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

it('names the parts BOOTH changed above the tabs', async () => {
  unmount = mountExtensionMenu({ countExcluded: () => 0, brokenParts: ['itemCards'] });
  const shadow = await openMenu();

  const notice = shadow.querySelector('.broken-notice')!;
  expect(notice.textContent).toContain('BOOTH の仕様変更により無効化中');
  expect(notice.querySelectorAll('li')).toHaveLength(1);
  expect(notice.nextElementSibling!.classList.contains('tabs')).toBe(true);
});

it('shows no notice while every part works', async () => {
  unmount = mountExtensionMenu({ countExcluded: () => 0, brokenParts: [] });
  const shadow = await openMenu();
  expect(shadow.querySelector('.broken-notice')).toBeNull();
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
  await detectedAvatarsItem.setValue([{ id: 1, name: 'オリジナル3Dモデル「しなの」' }]);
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

  const avatarItems = [...shadow.querySelectorAll('.avatar-list li')];
  expect(avatarItems.map((item) => item.querySelector('a')!.textContent)).toEqual(['Plum', 'しなの']);
  const [, removeButton] = avatarItems[0]!.querySelectorAll<HTMLButtonElement>('.link-button');
  removeButton!.click();
  await flush();
  expect(await manualAvatarsItem.getValue()).toEqual([]);
});

it('renames an avatar from the list and keeps the full title as a tooltip', async () => {
  await detectedAvatarsItem.setValue([{ id: 1, name: 'オリジナル3Dモデル「しなの」' }]);
  unmount = mountExtensionMenu({ countExcluded: () => 0 });
  const shadow = await openMenu();
  expect(shadow.querySelector('.avatar-list a')!.getAttribute('title')).toBe('オリジナル3Dモデル「しなの」');

  shadow.querySelector<HTMLButtonElement>('.avatar-list .link-button')!.click();
  await flush();
  const input = shadow.querySelector<HTMLInputElement>('.rename-form input')!;
  expect(input.value).toBe('しなの');
  input.value = 'シナノ';
  shadow.querySelector<HTMLFormElement>('.rename-form')!.requestSubmit();
  await flush();

  expect(await avatarDisplayNamesItem.getValue()).toEqual({ 1: 'シナノ' });
  expect(shadow.querySelector('.rename-form')).toBeNull();
  expect(shadow.querySelector('.avatar-list a')!.textContent).toBe('シナノ');
});

it('switches the theme and marks the chosen one', async () => {
  unmount = mountExtensionMenu({ countExcluded: () => 0 });
  const shadow = await openMenu();
  const themeButton = (label: string) =>
    [...shadow.querySelectorAll<HTMLButtonElement>('.segmented button')].find(
      (button) => button.textContent === label,
    )!;

  expect(themeButton('システム').getAttribute('aria-pressed')).toBe('true');

  themeButton('ダーク').click();
  await flush();
  expect(await themeItem.getValue()).toBe('dark');
  expect(themeButton('ダーク').getAttribute('aria-pressed')).toBe('true');
  expect(themeButton('システム').getAttribute('aria-pressed')).toBe('false');
});

it('groups settings into tabs and keeps the chosen tab across re-renders', async () => {
  unmount = mountExtensionMenu({ countExcluded: () => 0 });
  const shadow = await openMenu();
  const visiblePanels = () =>
    [...shadow.querySelectorAll<HTMLElement>('.tab-panel')].filter((tabPanel) => !tabPanel.hidden);

  expect(visiblePanels().map((tabPanel) => tabPanel.dataset.tab)).toEqual(['boothPage']);

  shadow.querySelector<HTMLButtonElement>('#tab-avatars')!.click();
  expect(visiblePanels().map((tabPanel) => tabPanel.dataset.tab)).toEqual(['avatars']);
  expect(shadow.querySelector('#tab-avatars')!.getAttribute('aria-selected')).toBe('true');

  await ngRulesItem.setValue({ shopSubdomains: ['someshop'], keywords: [], tags: [] });
  await flush();
  expect(visiblePanels().map((tabPanel) => tabPanel.dataset.tab)).toEqual(['avatars']);
});

it('reorders avatars by dragging a row onto another', async () => {
  await detectedAvatarsItem.setValue([
    { id: 1, name: 'A' },
    { id: 2, name: 'B' },
    { id: 3, name: 'C' },
  ]);
  unmount = mountExtensionMenu({ countExcluded: () => 0 });
  const shadow = await openMenu();
  const rows = () => [...shadow.querySelectorAll<HTMLLIElement>('.avatar-list li')];
  // happy-dom lays nothing out, so every row's midpoint is 0: a negative clientY drops before it.
  const drag = (type: string, row: HTMLLIElement, clientY = 0) =>
    row.dispatchEvent(new MouseEvent(type, { bubbles: true, cancelable: true, clientY }));

  const [first, , third] = rows();
  drag('dragstart', third!);
  drag('dragover', first!, -1);
  expect(first!.classList.contains('drop-before')).toBe(true);
  drag('drop', first!, -1);
  drag('dragend', third!);
  await flush();

  expect(await avatarOrderItem.getValue()).toEqual([3, 1, 2]);
  expect(rows().map((row) => row.querySelector('a')!.textContent)).toEqual(['C', 'A', 'B']);
});

it('turns BOOTH\'s own sections on from the display tab, recently viewed first', async () => {
  unmount = mountExtensionMenu({ countExcluded: () => 0 });
  const shadow = await openMenu();
  shadow.querySelector<HTMLButtonElement>('#tab-boothPage')!.click();
  const labels = [...shadow.querySelectorAll<HTMLLabelElement>('#tabpanel-boothPage label')];
  expect(labels.map((label) => label.textContent)).toEqual([
    '「最近見た商品」を表示',
    'トップページの「注目のリンク」を表示',
    '英語版の BOOTH に残る日本語を英語にする',
    'セール情報を価格の横に表示',
    '検索バーでのカテゴリ選択',
    '無限スクロール',
  ]);

  const turnOn = async (labelText: string) => {
    const checkbox = labels.find((label) => label.textContent === labelText)!.querySelector('input')!;
    expect(checkbox.checked).toBe(false);
    checkbox.checked = true;
    checkbox.dispatchEvent(new Event('change'));
    await flush();
  };
  await turnOn('「最近見た商品」を表示');
  expect(await showRecentlyViewedItem.getValue()).toBe(true);
  await turnOn('トップページの「注目のリンク」を表示');
  expect(await showFeaturedLinksItem.getValue()).toBe(true);
});

it('turns the sale labels off from the display tab', async () => {
  unmount = mountExtensionMenu({ countExcluded: () => 0 });
  const shadow = await openMenu();
  shadow.querySelector<HTMLButtonElement>('#tab-boothPage')!.click();
  const checkbox = [...shadow.querySelectorAll<HTMLLabelElement>('#tabpanel-boothPage label')]
    .find((label) => label.textContent === 'セール情報を価格の横に表示')!
    .querySelector('input')!;
  expect(checkbox.checked).toBe(true);
  checkbox.checked = false;
  checkbox.dispatchEvent(new Event('change'));
  await flush();
  expect((await settingsItem.getValue()).showSaleLabels).toBe(false);
});

it('turns infinite scroll off from the display tab', async () => {
  unmount = mountExtensionMenu({ countExcluded: () => 0 });
  const shadow = await openMenu();
  shadow.querySelector<HTMLButtonElement>('#tab-boothPage')!.click();
  const checkbox = [...shadow.querySelectorAll<HTMLLabelElement>('#tabpanel-boothPage label')]
    .find((label) => label.textContent === '無限スクロール')!
    .querySelector('input')!;
  expect(checkbox.checked).toBe(true);
  checkbox.checked = false;
  checkbox.dispatchEvent(new Event('change'));
  await flush();
  expect((await settingsItem.getValue()).infiniteScroll).toBe(false);
});

it('turns the search category picker off from the display tab', async () => {
  unmount = mountExtensionMenu({ countExcluded: () => 0 });
  const shadow = await openMenu();
  shadow.querySelector<HTMLButtonElement>('#tab-boothPage')!.click();
  const checkbox = [...shadow.querySelectorAll<HTMLLabelElement>('#tabpanel-boothPage label')]
    .find((label) => label.textContent === '検索バーでのカテゴリ選択')!
    .querySelector('input')!;
  expect(checkbox.checked).toBe(true);
  checkbox.checked = false;
  checkbox.dispatchEvent(new Event('change'));
  await flush();
  expect(await searchIn3dModelsItem.getValue()).toBe(false);
});

it('switches how excluded items are shown from the exclusion tab', async () => {
  unmount = mountExtensionMenu({ countExcluded: () => 0 });
  const shadow = await openMenu();
  shadow.querySelector<HTMLButtonElement>('#tab-exclusion')!.click();
  const modeButton = (label: string) =>
    [...shadow.querySelectorAll<HTMLButtonElement>('#tabpanel-exclusion .segmented button')].find(
      (button) => button.textContent === label,
    )!;

  expect(modeButton('非表示').getAttribute('aria-pressed')).toBe('true');

  modeButton('折りたたみ').click();
  await flush();
  expect((await settingsItem.getValue()).ngDisplayMode).toBe('collapse');
  expect(modeButton('折りたたみ').getAttribute('aria-pressed')).toBe('true');
  expect(modeButton('非表示').getAttribute('aria-pressed')).toBe('false');
});

it('turns the owned badge off and seen-item dimming on from the badges tab, keeping both', async () => {
  unmount = mountExtensionMenu({ countExcluded: () => 0 });
  const shadow = await openMenu();
  shadow.querySelector<HTMLButtonElement>('#tab-badges')!.click();
  const toggle = async (labelText: string) => {
    const checkbox = [...shadow.querySelectorAll<HTMLLabelElement>('#tabpanel-badges label')]
      .find((label) => label.textContent === labelText)!
      .querySelector('input')!;
    checkbox.checked = !checkbox.checked;
    checkbox.dispatchEvent(new Event('change'));
    await flush();
  };

  await toggle('購入・受取・取得済みの商品にバッジを表示');
  await toggle('閲覧済みの商品を薄く表示');
  const settings = await settingsItem.getValue();
  expect(settings.showOwnedBadge).toBe(false);
  expect(settings.dimSeenItems).toBe(true);
});

it('updates the page count while open when items are excluded later', async () => {
  let count = 0;
  let notify: () => void = () => {};
  const stop = vi.fn();
  unmount = mountExtensionMenu({
    countExcluded: () => count,
    onExcludedChange: (listener) => {
      notify = listener;
      return stop;
    },
  });
  const shadow = await openMenu();
  count = 7;
  notify();
  expect(shadow.querySelector('.panel-summary')!.textContent).toBe('このページで 7 件を除外中');

  unmount();
  expect(stop).toHaveBeenCalled();
});
