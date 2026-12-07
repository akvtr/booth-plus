import type { Page } from '@playwright/test';
import { expect, test } from './test';

const ITEM_LIST_PAGE = 'https://booth.pm/ja/items';
// What the dark theme turns BOOTH's white surfaces and dark text into.
const DARK_SURFACE = 'rgb(31, 31, 31)';
const LIGHT_TEXT = 'rgb(204, 213, 225)';
const WHITE = 'rgb(255, 255, 255)';
const DARK_CLASS = /\bbp-dark\b/;

async function openItemList(page: Page, colorScheme: 'light' | 'dark'): Promise<void> {
  await page.emulateMedia({ colorScheme });
  await page.goto(ITEM_LIST_PAGE);
}

test('darkens the colors of the page\'s linked stylesheets while the OS is dark', async ({ page }) => {
  await openItemList(page, 'dark');
  await expect(page.locator('html')).toHaveClass(DARK_CLASS);
  await expect(page.locator('#surface')).toHaveCSS('background-color', DARK_SURFACE);
  await expect(page.locator('#surface')).toHaveCSS('color', LIGHT_TEXT);
});

// Firefox once converted only the stylesheets present when converting began (2026-12-05).
test('darkens a stylesheet added after load and the <style> inside a card', async ({ page }) => {
  await openItemList(page, 'dark');
  await expect(page.locator('#late-surface')).toHaveCSS('background-color', DARK_SURFACE);
  await expect(page.locator('#price')).toHaveCSS('background-color', DARK_SURFACE);
});

test('keeps the page light while the OS is light', async ({ page }) => {
  await openItemList(page, 'light');
  // The card buttons show the extension has run.
  await expect(page.locator('.bp-card-menu-button')).toHaveCount(1);
  await expect(page.locator('html')).not.toHaveClass(DARK_CLASS);
  await expect(page.locator('#surface')).toHaveCSS('background-color', WHITE);
});

test('turns dark from the menu regardless of the OS', async ({ page }) => {
  await openItemList(page, 'light');
  await page.getByRole('button', { name: 'Booth Plus', exact: true }).click();
  await page.getByRole('dialog', { name: 'Booth Plus' }).getByRole('button', { name: 'ダーク' }).click();

  await expect(page.locator('html')).toHaveClass(DARK_CLASS);
  await expect(page.locator('#surface')).toHaveCSS('background-color', DARK_SURFACE);
});
