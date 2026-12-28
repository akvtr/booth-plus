import type { Page } from '@playwright/test';
import { expect, test } from './test';

// Four pages with wish counts [0, 10, 11, 1234], [3], [5] and [50]; see WISH_COUNTS in test.ts.
const WISH_LIST = 'https://booth.pm/ja/search/wishes';
const card = (page: Page, id: number) => page.locator(`li.item-card[data-product-id="${id}"]`);

async function openMenu(page: Page) {
  await page.getByRole('button', { name: 'Booth Plus', exact: true }).click();
  return page.getByRole('dialog', { name: 'Booth Plus' });
}

async function turnInfiniteScrollOff(page: Page) {
  // A page without results, so nothing loads before the setting is off.
  await page.goto('https://booth.pm/ja');
  const menu = await openMenu(page);
  await menu.getByRole('checkbox', { name: '無限スクロール' }).uncheck();
  await expect(menu.getByRole('checkbox', { name: '無限スクロール' })).not.toBeChecked();
}

test('hides items at or below the number, closes the gap and suggests infinite scroll once', async ({ page }) => {
  await turnInfiniteScrollOff(page);
  await page.goto(WISH_LIST);
  await expect(card(page, 103)).toContainText('1234');
  const firstPlace = (await card(page, 100).boundingBox())!;

  const menu = await openMenu(page);
  await menu.getByRole('tab', { name: '除外' }).click();
  await menu.getByRole('textbox', { name: '非表示にするスキ数の上限' }).fill('10');
  // Leaves the input by clicking the checkbox: both changes must be saved.
  await menu.getByRole('checkbox', { name: 'スキ数で非表示' }).click();
  await expect(card(page, 100)).toBeHidden();
  await expect(card(page, 101)).toBeHidden();
  await expect(card(page, 102)).toBeVisible();
  const movedUp = (await card(page, 102).boundingBox())!;
  expect([movedUp.x, movedUp.y]).toEqual([firstPlace.x, firstPlace.y]);

  await menu.getByRole('button', { name: '無限スクロールをオンにする' }).click();
  await expect(menu.getByRole('button', { name: '無限スクロールをオンにする' })).toHaveCount(0);
  // The next page is loaded without a reload, filtered by its requested counts.
  await expect(card(page, 200)).toBeAttached();
  await expect(card(page, 200)).toBeHidden();

  await page.goto(WISH_LIST);
  await expect(card(page, 101)).toBeHidden();
  await expect(card(page, 102)).toBeVisible();
});

test('pauses at each page with nothing to show, until the button is pressed', async ({ page }) => {
  await turnInfiniteScrollOff(page);
  const menu = page.getByRole('dialog', { name: 'Booth Plus' });
  await menu.getByRole('tab', { name: '除外' }).click();
  await menu.getByRole('textbox', { name: '非表示にするスキ数の上限' }).fill('2000');
  await menu.getByRole('checkbox', { name: 'スキ数で非表示' }).click();
  await expect(menu.getByRole('button', { name: '無限スクロールをオンにする' })).toBeVisible();

  // Off: everything is hidden, nothing is loaded, and the pager still leads on.
  await page.goto(WISH_LIST);
  await expect(page.getByText('絞り込みにより表示できる商品がありません')).toBeVisible();
  await expect(page.locator('.pager a[rel="next"]')).toBeVisible();
  await expect(card(page, 200)).toHaveCount(0);

  await openMenu(page);
  await menu.getByRole('checkbox', { name: '無限スクロール' }).check();
  await page.keyboard.press('Escape');
  const loadNext = page.getByRole('button', { name: '次のページを読み込む' });
  await expect(loadNext).toBeVisible();
  await expect(card(page, 200)).toBeAttached();
  await page.evaluate(() => dispatchEvent(new Event('scroll')));
  await expect(card(page, 300)).toHaveCount(0);

  await loadNext.click();
  await expect(card(page, 300)).toBeAttached();
  await expect(loadNext).toBeVisible();
  await loadNext.click();
  // The last page: nothing left to load, so no button.
  await expect(card(page, 400)).toBeAttached();
  await expect(loadNext).toHaveCount(0);
});
