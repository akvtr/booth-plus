import { expect, test } from './test';

const TOP_PAGE = 'https://booth.pm/ja';
const BRAND_RED = 'rgb(252, 77, 80)';

test('shows the menu button as a red B+ tile beside the search box', async ({ page }) => {
  await page.goto(TOP_PAGE);
  const button = page.getByRole('button', { name: 'B+' });
  await expect(button).toBeVisible();
  await expect(button).toHaveCSS('background-color', BRAND_RED);
  await expect(button).toHaveCSS('border-radius', '8px');

  // Vertically centered on the 32px search box rather than stretched to its height.
  const searchBox = (await page.locator('.item-search-box').boundingBox())!;
  const buttonBox = (await button.boundingBox())!;
  expect(buttonBox.height).toBe(30);
  expect(Math.abs(buttonBox.y + buttonBox.height / 2 - (searchBox.y + searchBox.height / 2))).toBeLessThanOrEqual(1);

  await button.click();
  await expect(page.getByRole('dialog', { name: 'Booth Plus' })).toBeVisible();
});
