import { expect, test } from './test';

// A list with a second page; see FIXTURE_ROUTES in test.ts.
const PAGED_LIST = 'https://booth.pm/ja/search/paged';

test('adds the next page\'s cards below a separator and moves the address to that page', async ({ page }) => {
  await page.goto(PAGED_LIST);
  // The fixture is shorter than the window, so the pager is near from the start.
  await expect(page.getByText('— 2 ページ目 —')).toBeVisible();
  await expect(page.locator('li.item-card')).toHaveCount(2);
  await expect(page).toHaveURL(`${PAGED_LIST}?page=2`);

  // The added card gets the card features like the first one.
  await expect(page.locator('li.item-card[data-product-id="2"] .bp-card-menu-button')).toBeAttached();
  // The last page has no next link, so nothing more is loaded.
  await expect(page.locator('.pager a[rel="next"]')).toHaveCount(0);
});

test('loads nothing more while infinite scroll is turned off', async ({ page }) => {
  await page.goto(PAGED_LIST);
  await expect(page.getByText('— 2 ページ目 —')).toBeVisible();

  await page.getByRole('button', { name: 'Booth Plus', exact: true }).click();
  const menu = page.getByRole('dialog', { name: 'Booth Plus' });
  await menu.getByRole('tab', { name: '表示' }).click();
  await menu.getByRole('checkbox', { name: '無限スクロール' }).uncheck();

  await page.goto(PAGED_LIST);
  await expect(page.locator('.bp-card-menu-button')).toHaveCount(1);
  await expect(page.getByText('— 2 ページ目 —')).toHaveCount(0);
  await expect(page).toHaveURL(PAGED_LIST);
});
