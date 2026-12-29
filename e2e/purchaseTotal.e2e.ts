import type { Locator } from '@playwright/test';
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

async function expectNothingCutOff(panel: Locator): Promise<void> {
  const overflowing = await panel.evaluate((host) =>
    [...host.shadowRoot!.querySelectorAll('.toolbar, .toolbar *')]
      .filter((part) => part.scrollWidth > part.clientWidth && getComputedStyle(part).display !== 'inline')
      .map((part) => part.className),
  );
  expect(overflowing).toEqual([]);
}

for (const colorScheme of ['light', 'dark'] as const) {
  test(`highlights the total (${colorScheme})`, async ({ page }, testInfo) => {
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
  });
}

// Fourteen years, one order each. The ids count up from 1.
const FIRST_YEAR = 2013;
const LONG_HISTORY_AMOUNTS = [1, 0, 1200, 98_000, 5_400_000, 300, 0, 0, 72_000, 1_234_567_890_123, 10, 640_000, 2_500_000_000, 987_654_321_012];

for (const [language, totalLabel, totalText, detailsText] of [
  ['ja', '購入金額を集計', /^¥ [\d,]+$/, /^14 件 \/ 最終集計: /],
  ['en', 'Total my purchases', /^[\d,]+ JPY$/, /^14 orders \/ Last updated: /],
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
  });
}
