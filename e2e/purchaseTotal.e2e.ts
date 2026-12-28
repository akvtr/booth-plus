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
