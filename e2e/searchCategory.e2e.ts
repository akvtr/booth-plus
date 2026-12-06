import { expect, test } from './test';

const TOP_PAGE = 'https://booth.pm/ja';
const THREE_D_CLOTHING_PAGE = 'https://booth.pm/ja/browse/3D%E8%A1%A3%E8%A3%85';

test('rounds the search box into a pill and widens it', async ({ page }) => {
  await page.goto(TOP_PAGE);
  const input = page.getByPlaceholder('キーワードを入力');
  await expect(page.getByRole('button', { name: /^検索するカテゴリ/ })).toBeVisible();

  await expect(input).toHaveCSS('border-top-left-radius', '16px');
  await expect(page.getByText('詳細')).toHaveCSS('border-top-right-radius', '16px');
  await expect(page.locator('form.item-search')).toHaveCSS('max-width', '610px');
});

test('keeps typed text clear of the category picker', async ({ page }) => {
  await page.goto(TOP_PAGE);
  const picker = page.getByRole('button', { name: /^検索するカテゴリ/ });
  await expect(picker).toBeVisible();

  const pickerBox = (await picker.boundingBox())!;
  const input = page.getByPlaceholder('キーワードを入力');
  const textEnd = () =>
    input.evaluate((element) => {
      const box = element.getBoundingClientRect();
      return box.right - parseFloat(getComputedStyle(element).paddingRight);
    });
  // The padding follows the picker's width, measured by a ResizeObserver once it is placed.
  await expect.poll(textEnd).toBeLessThanOrEqual(pickerBox.x);
});

test('lists clearing the category, then the whole 3D model category and its children', async ({ page }) => {
  await page.goto(TOP_PAGE);
  const picker = page.getByRole('button', { name: '検索するカテゴリ: 3Dモデル' });
  await picker.click();

  const menu = page.getByRole('menu', { name: '検索するカテゴリ' });
  await expect(menu).toBeVisible();
  const options = menu.getByRole('menuitemradio');
  await expect(options).toHaveCount(14);
  await expect(options.first()).toHaveText('解除');
  await expect(options.first()).toBeInViewport();
  await expect(options.nth(2)).toHaveText('3Dキャラクター');
  const wholeThreeD = menu.getByRole('menuitemradio', { name: '3Dモデル全体' });
  await expect(wholeThreeD).toHaveAttribute('aria-checked', 'true');
  // The checked option takes focus, so the arrow keys start from it.
  await expect(wholeThreeD).toBeFocused();

  await page.keyboard.press('Escape');
  await expect(menu).toBeHidden();
  await expect(picker).toBeFocused();
});

test('searches the chosen category', async ({ page }) => {
  await page.goto(TOP_PAGE);
  await page.getByRole('button', { name: /^検索するカテゴリ/ }).click();
  await page.getByRole('menuitemradio', { name: '3D衣装' }).click();

  await expect(page.getByRole('button', { name: '検索するカテゴリ: 3D衣装' })).toBeVisible();
  // Choosing returns focus to the keywords, so Enter searches straight away.
  await page.keyboard.type('hair');
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(`${THREE_D_CLOTHING_PAGE}?q=hair`);
});

test('leaves a search in every category to BOOTH', async ({ page }) => {
  await page.goto(TOP_PAGE);
  await page.getByRole('button', { name: /^検索するカテゴリ/ }).click();
  await page.getByRole('menuitemradio', { name: '解除' }).click();

  await page.getByPlaceholder('キーワードを入力').fill('hair');
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL('https://booth.pm/ja/search/hair');
});

test('starts on the category of a category page', async ({ page }) => {
  await page.goto(THREE_D_CLOTHING_PAGE);
  await expect(page.getByRole('button', { name: '検索するカテゴリ: 3D衣装' })).toBeVisible();
});
