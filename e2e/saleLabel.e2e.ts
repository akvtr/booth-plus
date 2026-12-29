import type { Locator } from '@playwright/test';
import { expect, test } from './test';

const SALE_LABEL_PAGE = 'https://booth.pm/ja/search/sale-labels';
const LABEL = '.bp-sale-label';
const LABEL_TEXT = '.bp-sale-label__text';
// Layout positions may differ by a rounding error between elements.
const PIXEL_TOLERANCE = 0.5;

/** The y position of the text baseline inside the element, found with an empty inline block, which sits on it. */
function baselineOf(locator: Locator): Promise<number> {
  return locator.evaluate((element) => {
    const probe = document.createElement('span');
    probe.style.display = 'inline-block';
    element.append(probe);
    const { bottom } = probe.getBoundingClientRect();
    probe.remove();
    return bottom;
  });
}

for (const type of ['legacy', 'modern', 'shop']) {
  test(`puts the label beside the price of a ${type} card without moving anything`, async ({ page }) => {
    await page.goto(SALE_LABEL_PAGE);
    const rows = page.locator(`#${type} [data-row]`);
    const [saleRow, regularRow] = [rows.nth(0), rows.nth(1)];
    const label = saleRow.locator(LABEL_TEXT);
    await expect(label).toHaveText('30% OFF');
    await expect(regularRow.locator(LABEL)).toHaveCount(0);

    const price = saleRow.locator(':scope > :first-child');
    const priceBox = (await price.boundingBox())!;
    const labelBox = (await label.boundingBox())!;
    expect(labelBox.x - (priceBox.x + priceBox.width)).toBeCloseTo(6, 0);
    // The label takes over the price's line just before it is painted, which can be after it was found.
    await expect
      .poll(async () => Math.abs((await baselineOf(label)) - (await baselineOf(price))))
      .toBeLessThanOrEqual(PIXEL_TOLERANCE);

    const saleRowBox = (await saleRow.boundingBox())!;
    const regularRowBox = (await regularRow.boundingBox())!;
    expect(saleRowBox.height).toBe(regularRowBox.height);
    for (const selector of [':scope > :first-child', 'button.wish']) {
      const inSale = (await saleRow.locator(selector).boundingBox())!;
      const inRegular = (await regularRow.locator(selector).boundingBox())!;
      expect(inSale.x).toBeCloseTo(inRegular.x, 1);
      expect(inSale.width).toBeCloseTo(inRegular.width, 1);
      expect(inSale.y - saleRowBox.y).toBeCloseTo(inRegular.y - regularRowBox.y, 1);
    }
  });
}

test('shortens the label when space is short, hides it when there is none, and follows later changes', async ({ page }) => {
  await page.goto(SALE_LABEL_PAGE);
  const labels = page.locator(`#widths ${LABEL_TEXT}`);
  await expect(labels).toHaveText(['1,000円 OFF', 'SALE', 'SALE']);
  await expect(labels.nth(1)).toBeVisible();
  await expect(labels.nth(2)).toBeHidden();

  await page.locator('#widths li').nth(2).evaluate((card) => (card.style.width = '200px'));
  await expect(labels.nth(2)).toHaveText('1,000円 OFF');
  await expect(labels.nth(2)).toBeVisible();

  // BOOTH's scripts fill in the wish button after the page has loaded.
  await page.locator('#widths button.wish').nth(0).evaluate((button) => (button.style.width = '100px'));
  await expect(labels.nth(0)).toHaveText('SALE');
});
