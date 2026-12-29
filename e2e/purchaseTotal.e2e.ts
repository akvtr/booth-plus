import { readFile } from 'node:fs/promises';
import type { Locator, Page, TestInfo } from '@playwright/test';
import { expect, test } from './test';

const ORDERS_PAGE = 'https://accounts.booth.pm/orders';
const NARROW_WINDOW = { width: 480, height: 900 };

for (const colorScheme of ['light', 'dark'] as const) {
  test(`lists a month's orders from every page of the history (${colorScheme})`, async ({ page }, testInfo) => {
    await page.emulateMedia({ colorScheme });
    await page.setViewportSize(NARROW_WINDOW);
    await page.goto(ORDERS_PAGE);
    await page.getByRole('button', { name: '購入金額を集計' }).click();

    const panel = page.locator('booth-plus-purchase-total');
    const december = panel.getByRole('button', { name: '12月: ¥ 3,000' });
    const january = panel.getByRole('button', { name: '1月: ¥ 0', exact: true });
    await expect(december).toBeVisible();

    const requests: string[] = [];
    page.on('request', (request) => requests.push(request.url()));
    const fillColor = () => december.locator('.bar-fill').evaluate((fill) => getComputedStyle(fill).backgroundColor);
    const unselectedColor = await fillColor();

    await december.focus();
    await page.keyboard.press('Enter');
    await expect(panel.getByRole('heading', { name: '2026年12月の購入内容(3 件・¥ 3,000)' })).toBeVisible();
    await expect(december).toBeFocused();
    await expect(december).toHaveAttribute('aria-pressed', 'true');
    expect(await fillColor()).toBe(unselectedColor);
    const orders = panel.getByRole('listitem');
    await expect(orders).toHaveCount(3);
    await expect(orders.first()).toContainText('冬のコート');
    await expect(orders.last()).toContainText('先に買った靴');
    await expect(orders.first().getByRole('link')).toHaveAttribute('href', '/orders/5');
    // The long name wraps instead of widening the list.
    expect(await panel.locator('.month-orders').evaluate((list) => list.scrollWidth <= list.clientWidth)).toBe(true);
    await panel.screenshot({ path: testInfo.outputPath('month-orders.png') });

    await january.focus();
    await page.keyboard.press('Space');
    await expect(panel.getByText('この月の購入はありません')).toBeVisible();
    // Another month is chosen, so December fades.
    expect(await fillColor()).not.toBe(unselectedColor);

    await panel.getByRole('button', { name: '絞り込みを解除' }).click();
    await expect(orders).toHaveCount(0);
    await expect(january).toBeFocused();
    expect(requests).toEqual([]);
  });
}

const PNG_SIGNATURE = '89504e470d0a1a0a';
// Points inside the image, in real pixels: twice the layout's own units. The bars are sampled near their left ends.
const BAR_X = 2 * 136;
const SAMPLED_POINTS = {
  background: [0, 0],
  year2025: [BAR_X, 2 * 200],
  year2026: [BAR_X, 2 * 232],
  december: [BAR_X, 2 * 664],
} as const;

async function saveImage(page: Page, panel: Locator, buttonName: string, testInfo: TestInfo, outputName: string) {
  const downloadStarted = page.waitForEvent('download');
  await panel.getByRole('button', { name: buttonName }).click();
  const download = await downloadStarted;
  const path = testInfo.outputPath(outputName);
  await download.saveAs(path);
  const bytes = await readFile(path);
  expect(bytes.subarray(0, 8).toString('hex')).toBe(PNG_SIGNATURE);
  return { fileName: download.suggestedFilename(), bytes };
}

/** Decodes the image once, in the browser, and reads its size and the colours at the sampled points. */
function decodeImage(page: Page, bytes: Buffer) {
  return page.evaluate(
    async ([encoded, points]) => {
      const bitmap = await createImageBitmap(new Blob([Uint8Array.from(atob(encoded), (character) => character.charCodeAt(0))]));
      const context = new OffscreenCanvas(bitmap.width, bitmap.height).getContext('2d', { willReadFrequently: true })!;
      context.drawImage(bitmap, 0, 0);
      const colourAt = ([x, y]: readonly [number, number]) =>
        `rgb(${[...context.getImageData(x, y, 1, 1).data.slice(0, 3)].join(', ')})`;
      return {
        size: [bitmap.width, bitmap.height],
        colours: {
          background: colourAt(points.background),
          year2025: colourAt(points.year2025),
          year2026: colourAt(points.year2026),
          december: colourAt(points.december),
        },
      };
    },
    [bytes.toString('base64'), SAMPLED_POINTS] as const,
  );
}

/** The colour a design token has now, as computed styles write it. */
function tokenColour(panel: Locator, token: string): Promise<string> {
  return panel.evaluate((host, name) => {
    const probe = document.createElement('span');
    probe.style.color = `var(${name})`;
    host.after(probe);
    const { color } = getComputedStyle(probe);
    probe.remove();
    return color;
  }, token);
}

async function expectNothingCutOff(panel: Locator): Promise<void> {
  const overflowing = await panel.evaluate((host) =>
    [...host.shadowRoot!.querySelectorAll('.toolbar, .toolbar *')]
      .filter((part) => part.scrollWidth > part.clientWidth && getComputedStyle(part).display !== 'inline')
      .map((part) => part.className),
  );
  expect(overflowing).toEqual([]);
}

for (const colorScheme of ['light', 'dark'] as const) {
  test(`highlights the total and saves the charts as an image (${colorScheme})`, async ({ page }, testInfo) => {
    await page.emulateMedia({ colorScheme });
    await page.setViewportSize(NARROW_WINDOW);
    await page.goto(ORDERS_PAGE);
    const panel = page.locator('booth-plus-purchase-total');
    await panel.getByRole('button', { name: '購入金額を集計' }).click();

    const amount = panel.locator('.total-amount');
    await expect(amount).toHaveText('¥ 4,000');
    await expect(amount).toHaveCSS('font-size', '24px');
    await expect(amount).toHaveCSS('font-weight', '600');
    const details = panel.locator('.total-details');
    await expect(details).toContainText('4 件 / 最終集計: ');
    await expect(details).toHaveCSS('font-size', '13px');
    await expect(details).toHaveCSS('font-weight', '400');
    await expectNothingCutOff(panel);
    await panel.screenshot({ path: testInfo.outputPath('panel.png') });

    const requests: string[] = [];
    page.on('request', (request) => {
      if (request.url().startsWith('http')) requests.push(request.url());
    });
    const [surface, bar, mutedBar] = await Promise.all(
      ['--bp-color-surface', '--bp-color-chart-bar', '--bp-color-chart-bar-muted'].map((token) => tokenColour(panel, token)),
    );

    const latest = await saveImage(page, panel, '画像を保存', testInfo, 'image-2026.png');
    expect(latest.fileName).toBe('booth-plus-purchases-2026.png');
    expect(await decodeImage(page, latest.bytes)).toEqual({
      size: [1600, 1408],
      colours: { background: surface, year2025: mutedBar, year2026: bar, december: bar },
    });

    // An open month shows item names on the page, but must leave the image untouched.
    await panel.getByRole('button', { name: '12月: ¥ 3,000' }).click();
    await expect(panel.getByRole('listitem')).toHaveCount(3);
    const withOpenMonth = await saveImage(page, panel, '画像を保存', testInfo, 'image-2026-open-month.png');
    expect(withOpenMonth.bytes.equals(latest.bytes)).toBe(true);

    await panel.getByRole('button', { name: '2025年: ¥ 1,000' }).click();
    const earlier = await saveImage(page, panel, '画像を保存', testInfo, 'image-2025.png');
    expect(earlier.fileName).toBe('booth-plus-purchases-2025.png');
    expect((await decodeImage(page, earlier.bytes)).colours).toMatchObject({ year2025: bar, year2026: mutedBar });
    expect(requests).toEqual([]);
  });
}

// Fourteen years, one order each. The ids count up from 1.
const FIRST_YEAR = 2013;
const LONG_HISTORY_AMOUNTS = [1, 0, 1200, 98_000, 5_400_000, 300, 0, 0, 72_000, 1_234_567_890_123, 10, 640_000, 2_500_000_000, 987_654_321_012];

for (const [language, saveLabel, totalLabel, totalText, detailsText] of [
  ['ja', '画像を保存', '購入金額を集計', /^¥ [\d,]+$/, /^14 件 \/ 最終集計: /],
  ['en', 'Save image', 'Total my purchases', /^[\d,]+ JPY$/, /^14 orders \/ Last updated: /],
] as const) {
  test(`fits many years and very long amounts (${language})`, async ({ page }, testInfo) => {
    await page.route(/accounts\.booth\.pm\/orders/, (route) => {
      const [, id] = /\/orders\/(\d+)/.exec(route.request().url()) ?? [];
      const body = id
        ? `<div class="l-row"><div class="l-col-pc-9">¥ ${LONG_HISTORY_AMOUNTS[Number(id) - 1]!.toLocaleString('en-US')}</div></div>`
        : LONG_HISTORY_AMOUNTS.map(
            (_amount, index) => `<a class="nav-reverse" href="/orders/${index + 1}"><div class="order-state paid"></div>
              <div class="u-tpg-caption1">Item</div><div class="u-tpg-caption2">${FIRST_YEAR + index}/10/05 12:00:00</div></a>`,
          ).join('');
      return route.fulfill({
        contentType: 'text/html; charset=utf-8',
        body: `<!doctype html><html lang="${language}"><head><title>Orders</title></head><body>${body}</body></html>`,
      });
    });
    await page.setViewportSize(NARROW_WINDOW);
    await page.goto(ORDERS_PAGE);
    const panel = page.locator('booth-plus-purchase-total');
    await panel.getByRole('button', { name: totalLabel }).click();
    await expect(panel.locator('.total-amount')).toHaveText(totalText);
    await expect(panel.locator('.total-details')).toHaveText(detailsText);
    await expectNothingCutOff(panel);
    await panel.screenshot({ path: testInfo.outputPath('panel.png') });

    const image = await saveImage(page, panel, saveLabel, testInfo, 'image.png');
    expect((await decodeImage(page, image.bytes)).size).toEqual([1600, 2 * (256 + 32 * (LONG_HISTORY_AMOUNTS.length + 12))]);
  });
}
