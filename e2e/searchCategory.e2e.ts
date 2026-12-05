import { expect, test } from './test';

const TOP_PAGE = 'https://booth.pm/ja';

test('rounds the search box into a pill and widens it', async ({ page }) => {
  await page.goto(TOP_PAGE);

  await expect(page.getByPlaceholder('キーワードを入力')).toHaveCSS('border-top-left-radius', '16px');
  await expect(page.getByText('詳細')).toHaveCSS('border-top-right-radius', '16px');
  await expect(page.locator('form.item-search')).toHaveCSS('max-width', '610px');
});
