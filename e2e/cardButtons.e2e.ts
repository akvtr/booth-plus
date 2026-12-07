import type { Locator } from '@playwright/test';
import { expect, test } from './test';

const ITEM_LIST_PAGE = 'https://booth.pm/ja/items';

async function expectInside(inner: Locator, outer: Locator): Promise<void> {
  const innerBox = (await inner.boundingBox())!;
  const outerBox = (await outer.boundingBox())!;
  expect(innerBox.x).toBeGreaterThanOrEqual(outerBox.x);
  expect(innerBox.y).toBeGreaterThanOrEqual(outerBox.y);
  expect(innerBox.x + innerBox.width).toBeLessThanOrEqual(outerBox.x + outerBox.width);
  expect(innerBox.y + innerBox.height).toBeLessThanOrEqual(outerBox.y + outerBox.height);
}

test('shows the B+ button on the thumbnail of the card pointed at, and opens its menu there', async ({ page }) => {
  await page.goto(ITEM_LIST_PAGE);
  const card = page.locator('li.item-card').first();
  const thumbnail = card.locator('.item-card__thumbnail');
  const menuButton = card.getByRole('button', { name: 'Booth Plus メニュー', includeHidden: true });
  await expect(menuButton).toBeAttached();
  await expect(menuButton).toBeHidden();

  await card.hover();
  await expect(menuButton).toBeVisible();
  await expectInside(menuButton, thumbnail);

  await menuButton.click();
  const menu = card.getByRole('menu');
  await expect(menu.getByRole('menuitem', { name: 'このショップを除外' })).toBeVisible();
  // Opening the menu must not follow the thumbnail's link to the item page.
  await expect(page).toHaveURL(ITEM_LIST_PAGE);
});

test('puts the preview button on the thumbnail without leaving the list', async ({ page }) => {
  await page.goto(ITEM_LIST_PAGE);
  const card = page.locator('li.item-card').first();
  const previewButton = card.getByRole('button', { name: 'プレビュー' });
  await card.hover();
  await expect(previewButton).toBeVisible();
  await expectInside(previewButton, card.locator('.item-card__thumbnail'));

  await previewButton.click();
  await expect(page).toHaveURL(ITEM_LIST_PAGE);
});
