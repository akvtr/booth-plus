import type { Page } from '@playwright/test';
import { expect, test } from './test';

const ITEM_LIST_PAGE = 'https://booth.pm/ja/items';
const DASHBOARD_PAGE = 'https://accounts.booth.pm/dashboard';
const LIBRARY_PAGE = 'https://accounts.booth.pm/library';
const ORDERS_PAGE = 'https://accounts.booth.pm/orders';
const ORDER_PAGE = 'https://accounts.booth.pm/orders/1';
const SELLER_ADMIN_PAGE = 'https://manage.booth.pm/';
// The wide layout shows its preview panel from this window width.
const WIDE_WINDOW = { width: 1600, height: 900 };
// How long a page is given for content scripts that should not run to show up anyway.
const ABSENCE_SETTLE_MS = 1000;

const cardMenuButtons = (page: Page) => page.locator('.bp-card-menu-button');

/**
 * Opens a page where the extension is expected to add nothing visible. The dark theme runs on every
 * BOOTH host, so its class on <html> shows the extension is loaded before absences are checked.
 */
async function openQuietPage(page: Page, url: string): Promise<void> {
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.goto(url);
  await expect(page.locator('html')).toHaveClass(/\bbp-dark\b/);
  await page.waitForTimeout(ABSENCE_SETTLE_MS);
}

test('runs the card features, the wide layout and the menu on an item-list page', async ({ page }) => {
  await page.setViewportSize(WIDE_WINDOW);
  await page.goto(ITEM_LIST_PAGE);
  await expect(cardMenuButtons(page)).toHaveCount(1);
  await expect(page.locator('.item-card .bp-preview-button')).toHaveCount(1);
  await expect(page.locator('booth-plus-preview-panel')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Booth Plus', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: /^検索するカテゴリ/ })).toBeVisible();
});

test('runs the card features on the dashboard', async ({ page }) => {
  await page.goto(DASHBOARD_PAGE);
  await expect(cardMenuButtons(page)).toHaveCount(1);
});

test('records the open library page and shows the sync bar, without the item-list features', async ({ page }) => {
  await page.goto(LIBRARY_PAGE);
  await expect(page.locator('booth-plus-library-sync .status')).toHaveText(/^購入・受取・取得済み 2 件を記録中/);
  await page.waitForTimeout(ABSENCE_SETTLE_MS);
  await expect(page.locator('booth-plus-menu')).toHaveCount(0);
});

test('shows the purchase total on the order history', async ({ page }) => {
  await page.goto(ORDERS_PAGE);
  await expect(page.getByRole('button', { name: '購入金額を集計' })).toBeVisible();
  await expect(page.locator('booth-plus-menu')).toHaveCount(0);
});

test('shows no purchase total on an order\'s own page', async ({ page }) => {
  await openQuietPage(page, ORDER_PAGE);
  await expect(page.locator('booth-plus-purchase-total')).toHaveCount(0);
});

test('leaves seller admin pages alone', async ({ page }) => {
  await openQuietPage(page, SELLER_ADMIN_PAGE);
  await expect(cardMenuButtons(page)).toHaveCount(0);
  await expect(page.locator('booth-plus-menu')).toHaveCount(0);
});
