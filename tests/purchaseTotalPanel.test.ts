import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fakeBrowser } from 'wxt/testing/fake-browser';
import { renderBarChart } from '@/src/features/purchaseTotal/barChart';
import {
  OrderPageFormatError,
  OrdersSignInRequiredError,
  totalPurchases,
} from '@/src/features/purchaseTotal/orderHistory';
import { mountPurchaseTotalPanel } from '@/src/features/purchaseTotal/purchaseTotalPanel';
import { purchaseRecordsItem, purchasesTotaledAtItem, type PurchaseRecord } from '@/src/storage/items';

// The panel's own logic is under test; walking BOOTH's order pages is covered in orderHistory.test.ts.
vi.mock('@/src/features/purchaseTotal/orderHistory', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/src/features/purchaseTotal/orderHistory')>()),
  totalPurchases: vi.fn(),
}));

const flush = async () => {
  for (let i = 0; i < 5; i++) await new Promise((resolve) => setTimeout(resolve, 0));
};

const TOTALED_AT = Date.UTC(2026, 11, 5);

describe('renderBarChart', () => {
  let container: HTMLElement;
  beforeEach(() => {
    container = document.createElement('div');
    document.body.append(container);
  });
  afterEach(() => {
    document.body.innerHTML = '';
  });

  const columns = () => [...container.querySelectorAll<HTMLElement>('.column')];
  const fillHeights = () =>
    columns().map((column) => column.querySelector<HTMLElement>('.bar-fill')?.style.height ?? null);

  it('scales bars to the largest value and draws no fill for zero', () => {
    renderBarChart(container, [
      { label: 'A', value: 500 },
      { label: 'B', value: 0 },
      { label: 'C', value: 1000 },
    ]);
    expect(fillHeights()).toEqual(['50%', null, '100%']);
    expect(columns().map((column) => column.querySelector('.label')!.textContent)).toEqual(['A', 'B', 'C']);
    expect(columns()[2]!.getAttribute('aria-label')).toBe('C: ¥ 1,000');
  });

  it('draws an empty chart when every value is zero', () => {
    renderBarChart(container, [
      { label: 'A', value: 0 },
      { label: 'B', value: 0 },
    ]);
    expect(fillHeights()).toEqual([null, null]);
  });

  it('makes static bars focusable and names the amount in the tooltip while focused', () => {
    renderBarChart(container, [{ label: 'A', value: 1200 }]);
    const [column] = columns();
    const tooltip = container.querySelector<HTMLElement>('.tooltip')!;
    expect(column!.tagName).toBe('DIV');
    expect(column!.tabIndex).toBe(0);
    expect(tooltip.hidden).toBe(true);

    column!.dispatchEvent(new FocusEvent('focus'));
    expect(tooltip.hidden).toBe(false);
    expect(tooltip.textContent).toBe('A: ¥ 1,200');
    column!.dispatchEvent(new FocusEvent('blur'));
    expect(tooltip.hidden).toBe(true);

    column!.dispatchEvent(new PointerEvent('pointerenter'));
    expect(tooltip.hidden).toBe(false);
    column!.dispatchEvent(new PointerEvent('pointerleave'));
    expect(tooltip.hidden).toBe(true);
  });

  it('turns bars into buttons that mark the selected one and report clicks', () => {
    const onSelect = vi.fn();
    renderBarChart(
      container,
      [
        { label: 'A', value: 1 },
        { label: 'B', value: 2 },
      ],
      { selectedIndex: 1, onSelect },
    );
    expect(columns().map((column) => column.tagName)).toEqual(['BUTTON', 'BUTTON']);
    expect(columns().map((column) => column.getAttribute('aria-pressed'))).toEqual(['false', 'true']);

    columns()[0]!.click();
    expect(onSelect).toHaveBeenCalledWith(0);
  });

  it('replaces the previous chart', () => {
    renderBarChart(container, [{ label: 'A', value: 1 }]);
    renderBarChart(container, [{ label: 'B', value: 1 }]);
    expect(columns().map((column) => column.textContent)).toEqual(['B']);
  });
});

describe('mountPurchaseTotalPanel', () => {
  let unmount: () => void = () => {};

  beforeEach(() => {
    fakeBrowser.reset();
    vi.mocked(totalPurchases).mockReset();
  });
  afterEach(() => {
    unmount();
    document.body.innerHTML = '';
  });

  const shadow = () => document.querySelector('booth-plus-purchase-total')!.shadowRoot!;
  const status = () => shadow().querySelector('.status')!;
  const totalButton = () => shadow().querySelector<HTMLButtonElement>('.total-button')!;
  const yearlyChart = () => shadow().querySelectorAll<HTMLElement>('.chart')[0]!;
  const monthlyChart = () => shadow().querySelectorAll<HTMLElement>('.chart')[1]!;
  const yearBar = (label: string) =>
    [...yearlyChart().querySelectorAll<HTMLButtonElement>('.column')].find(
      (column) => column.querySelector('.label')!.textContent === label,
    )!;
  const monthlyHeading = () => monthlyChart().previousElementSibling!.textContent;

  function totalAs(records: Record<string, PurchaseRecord>): void {
    vi.mocked(totalPurchases).mockResolvedValueOnce(records);
  }

  async function clickTotal(): Promise<void> {
    totalButton().click();
    await flush();
  }

  it('says nothing was totaled yet and hides the charts', async () => {
    unmount = mountPurchaseTotalPanel();
    await flush();
    expect(status().textContent).toBe('購入金額は未集計です');
    expect(shadow().querySelector<HTMLElement>('.charts')!.hidden).toBe(true);
  });

  it('sits above the first order, or at the top of an empty history, until unmounted', () => {
    document.body.innerHTML = '<p id="filters"></p><a href="/orders/1"></a>';
    unmount = mountPurchaseTotalPanel();
    expect(document.querySelector('#filters')!.nextElementSibling!.tagName).toBe('BOOTH-PLUS-PURCHASE-TOTAL');
    unmount();
    expect(document.querySelector('booth-plus-purchase-total')).toBeNull();

    document.body.innerHTML = '<p id="empty"></p>';
    unmount = mountPurchaseTotalPanel();
    expect(document.body.firstElementChild!.tagName).toBe('BOOTH-PLUS-PURCHASE-TOTAL');
  });

  it('shows the remembered total with the latest year\'s months', async () => {
    await purchaseRecordsItem.setValue({
      1: { amount: 1000, month: '2024-03' },
      2: { amount: 2500, month: '2026-01' },
      3: { amount: 500, month: '2026-12' },
    });
    await purchasesTotaledAtItem.setValue(TOTALED_AT);
    unmount = mountPurchaseTotalPanel();
    await flush();

    expect(status().textContent).toContain('購入金額の合計 ¥ 4,000(3 件');
    // Years without purchases are kept so the chart reads as a timeline.
    expect([...yearlyChart().querySelectorAll('.label')].map((label) => label.textContent)).toEqual([
      '2024年',
      '2025年',
      '2026年',
    ]);
    expect(yearBar('2026年').getAttribute('aria-pressed')).toBe('true');
    expect(monthlyHeading()).toBe('2026年の月別(¥ 3,000)');
    expect(monthlyChart().querySelectorAll('.column')).toHaveLength(12);
  });

  it('shows another year\'s months when its bar is chosen', async () => {
    await purchaseRecordsItem.setValue({
      1: { amount: 1000, month: '2024-03' },
      2: { amount: 2500, month: '2026-01' },
    });
    unmount = mountPurchaseTotalPanel();
    await flush();

    yearBar('2024年').click();
    expect(yearBar('2024年').getAttribute('aria-pressed')).toBe('true');
    expect(yearBar('2026年').getAttribute('aria-pressed')).toBe('false');
    expect(monthlyHeading()).toBe('2024年の月別(¥ 1,000)');
    expect(monthlyChart().querySelectorAll('.column')[2]!.getAttribute('aria-label')).toBe('3月: ¥ 1,000');
  });

  it('replaces the remembered records with a new total, passing them on so only new orders are fetched', async () => {
    const remembered = { 1: { amount: 1000, month: '2025-05' } };
    await purchaseRecordsItem.setValue(remembered);
    unmount = mountPurchaseTotalPanel();
    await flush();

    // Order 1 was cancelled since the last total, so the new records drop it.
    totalAs({ 2: { amount: 300, month: '2026-02' } });
    await clickTotal();

    expect(vi.mocked(totalPurchases).mock.calls[0]![1]).toEqual(remembered);
    expect(await purchaseRecordsItem.getValue()).toEqual({ 2: { amount: 300, month: '2026-02' } });
    expect(await purchasesTotaledAtItem.getValue()).not.toBeNull();
    expect(status().textContent).toContain('購入金額の合計 ¥ 300(1 件');
    expect(totalButton().disabled).toBe(false);
  });

  it('reports progress and keeps the button disabled while totaling', async () => {
    let finish: (records: Record<string, PurchaseRecord>) => void = () => {};
    vi.mocked(totalPurchases).mockImplementationOnce(async ({ onProgress }) => {
      onProgress!({ phase: 'list', page: 2 });
      return new Promise((resolve) => (finish = resolve));
    });
    unmount = mountPurchaseTotalPanel();
    await flush();

    await clickTotal();
    expect(totalButton().disabled).toBe(true);
    expect(status().textContent).toBe('購入履歴を読み込み中… 2 ページ目');

    finish({});
    await flush();
    expect(totalButton().disabled).toBe(false);
  });

  it('keeps the chosen year across a new total, and falls back to the latest once it is gone', async () => {
    const records = {
      1: { amount: 1000, month: '2024-03' },
      2: { amount: 2500, month: '2026-01' },
    };
    await purchaseRecordsItem.setValue(records);
    unmount = mountPurchaseTotalPanel();
    await flush();
    yearBar('2024年').click();

    totalAs(records);
    await clickTotal();
    expect(monthlyHeading()).toBe('2024年の月別(¥ 1,000)');

    totalAs({ 2: { amount: 2500, month: '2026-01' } });
    await clickTotal();
    expect(monthlyHeading()).toBe('2026年の月別(¥ 2,500)');
  });

  it.each([
    [new OrdersSignInRequiredError(), 'ログインしてから集計してください'],
    [new OrderPageFormatError(), 'BOOTH の購入履歴の表示が変わったため集計できませんでした'],
    [new Error('HTTP 500'), '集計に失敗しました。時間をおいて再度お試しください'],
  ])('keeps the remembered records and explains a failure: %s', async (error, message) => {
    const remembered = { 1: { amount: 1000, month: '2025-05' } };
    await purchaseRecordsItem.setValue(remembered);
    await purchasesTotaledAtItem.setValue(TOTALED_AT);
    vi.mocked(totalPurchases).mockRejectedValueOnce(error);
    unmount = mountPurchaseTotalPanel();
    await flush();

    await clickTotal();
    expect(status().textContent).toBe(message);
    expect(status().classList.contains('error')).toBe(true);
    expect(totalButton().disabled).toBe(false);
    expect(await purchaseRecordsItem.getValue()).toEqual(remembered);
    expect(await purchasesTotaledAtItem.getValue()).toBe(TOTALED_AT);

    // The next successful total clears the error look.
    totalAs(remembered);
    await clickTotal();
    expect(status().classList.contains('error')).toBe(false);
  });
});
