import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fakeBrowser } from 'wxt/testing/fake-browser';
import { renderBarChart } from '@/src/features/purchaseTotal/barChart';
import {
  OrderPageFormatError,
  OrdersSignInRequiredError,
  totalPurchases,
} from '@/src/features/purchaseTotal/orderHistory';
import { createPurchaseImageBlob } from '@/src/features/purchaseTotal/purchaseImage';
import { mountPurchaseTotalPanel } from '@/src/features/purchaseTotal/purchaseTotalPanel';
import { purchaseRecordsItem, purchasesTotaledAtItem, type PurchaseRecord } from '@/src/storage/items';
import { flush } from './flush';

// The panel's own logic is under test; walking BOOTH's order pages is covered in orderHistory.test.ts.
vi.mock('@/src/features/purchaseTotal/orderHistory', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/src/features/purchaseTotal/orderHistory')>()),
  totalPurchases: vi.fn(),
}));
// happy-dom cannot draw; the image itself is covered in purchaseImage.test.ts.
vi.mock('@/src/features/purchaseTotal/purchaseImage', () => ({ createPurchaseImageBlob: vi.fn() }));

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
    vi.mocked(createPurchaseImageBlob).mockReset();
  });
  afterEach(() => {
    unmount();
    document.body.innerHTML = '';
  });

  const shadow = () => document.querySelector('booth-plus-purchase-total')!.shadowRoot!;
  const status = () => shadow().querySelector('.status')!;
  const totalButton = () => shadow().querySelector<HTMLButtonElement>('.total-button')!;
  const saveButton = () => shadow().querySelector<HTMLButtonElement>('.save-button')!;
  const saveError = () => shadow().querySelector('.save-error')!;
  const totalAmount = () => shadow().querySelector('.total-amount')?.textContent ?? null;
  const totalDetails = () => shadow().querySelector('.total-details')?.textContent ?? null;
  const yearlyChart = () => shadow().querySelectorAll<HTMLElement>('.chart')[0]!;
  const monthlyChart = () => shadow().querySelectorAll<HTMLElement>('.chart')[1]!;
  const yearBar = (label: string) =>
    [...yearlyChart().querySelectorAll<HTMLButtonElement>('.column')].find(
      (column) => column.querySelector('.label')!.textContent === label,
    )!;
  const monthlyHeading = () => shadow().querySelectorAll('.charts > .heading')[1]!.textContent;
  const monthBar = (month: number) => monthlyChart().querySelectorAll<HTMLButtonElement>('.column')[month - 1]!;
  const monthOrders = () => shadow().querySelector<HTMLElement>('.month-orders')!;
  const monthOrdersHeading = () => shadow().querySelector('.month-orders-header .heading')?.textContent ?? null;
  const clearMonthButton = () => shadow().querySelector<HTMLButtonElement>('.clear-month')!;
  const orderSummaries = () => [...monthOrders().querySelectorAll('.order-summary')].map((summary) => summary.textContent);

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
    expect(saveButton().hidden).toBe(true);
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

    const totaledAt = new Date(TOTALED_AT).toLocaleString('ja-JP');
    expect(totalAmount()).toBe('¥ 4,000');
    expect(totalDetails()).toBe(`3 件 / 最終集計: ${totaledAt}`);
    expect(status().textContent).toBe(`購入金額の合計 ¥ 4,000 3 件 / 最終集計: ${totaledAt}`);
    expect(saveButton().hidden).toBe(false);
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
    expect(totalAmount()).toBe('¥ 300');
    expect(totalDetails()).toMatch(/^1 件 /);
    expect(saveButton().hidden).toBe(false);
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

  describe('the orders of a month', () => {
    const records: Record<string, PurchaseRecord> = {
      1: { amount: 1000, month: '2024-03', orderedAt: '2024-03-02 10:00:00', itemSummary: 'Old hat' },
      2: { amount: 2500, month: '2026-03', orderedAt: '2026-03-01 10:00:00', itemSummary: '<b>Hat</b>' },
      3: { amount: 0, month: '2026-03', orderedAt: '2026-03-18 10:00:00', itemSummary: 'Free shoes' },
      4: { amount: 700, month: '2026-12', orderedAt: '2026-12-31 10:00:00' },
    };

    async function mountWith(saved: Record<string, PurchaseRecord>): Promise<void> {
      await purchaseRecordsItem.setValue(saved);
      unmount = mountPurchaseTotalPanel();
      await flush();
    }

    it('lists them under the chart when the month is chosen, without a request', async () => {
      const fetchSpy = vi.spyOn(globalThis, 'fetch');
      await mountWith(records);
      expect(monthOrders().hidden).toBe(true);
      expect(clearMonthButton().hidden).toBe(true);
      expect(monthlyChart().querySelector('.has-selection')).toBeNull();

      monthBar(3).click();
      expect(monthBar(3).getAttribute('aria-pressed')).toBe('true');
      expect(monthlyChart().querySelector('.has-selection')).not.toBeNull();
      expect(monthOrdersHeading()).toBe('2026年3月の購入内容(2 件・¥ 2,500)');
      expect(orderSummaries()).toEqual(['Free shoes', '<b>Hat</b>']);
      const row = monthOrders().querySelector('.order')!;
      expect(row.querySelector('.order-date')!.textContent).toBe('3月18日');
      expect(row.querySelector('.order-amount')!.textContent).toBe('¥ 0');
      expect(row.querySelector('a')!.getAttribute('href')).toBe('/orders/3');
      expect(row.querySelector('a')!.target).toBe('_blank');
      expect(monthOrders().querySelector('.hint')).toBeNull();
      expect(fetchSpy).not.toHaveBeenCalled();
      expect(totalPurchases).not.toHaveBeenCalled();
      fetchSpy.mockRestore();
    });

    it('switches months, says when one is empty, and closes on a second click', async () => {
      await mountWith(records);
      monthBar(3).click();
      monthBar(12).click();
      // No item name could be read for this order, though it was totaled with its date.
      expect(orderSummaries()).toEqual(['注文 #4']);
      expect(monthOrders().querySelector('.hint')).toBeNull();
      monthBar(1).click();
      expect(monthOrders().textContent).toBe('この月の購入はありません');
      monthBar(1).click();
      expect(monthOrders().hidden).toBe(true);
      expect(monthOrdersHeading()).toBeNull();
    });

    it('keeps the focus on the chosen bar, and returns it there when cleared', async () => {
      await mountWith(records);
      monthBar(3).focus();
      monthBar(3).click();
      expect(shadow().activeElement).toBe(monthBar(3));
      clearMonthButton().focus();
      clearMonthButton().click();
      expect(monthOrders().hidden).toBe(true);
      expect(shadow().activeElement).toBe(monthBar(3));
    });

    it('closes when another year is chosen, but not when the same year is', async () => {
      await mountWith(records);
      monthBar(3).click();
      yearBar('2026年').click();
      expect(monthOrders().hidden).toBe(false);
      yearBar('2024年').click();
      expect(monthOrders().hidden).toBe(true);
    });

    it('lists records saved without details, and suggests totaling again until that fills them in', async () => {
      await mountWith({ 2: { amount: 2500, month: '2026-03' }, 3: { amount: 0, month: '2026-03' } });
      monthBar(3).click();
      expect(orderSummaries()).toEqual(['注文 #3', '注文 #2']);
      expect(monthOrders().querySelector('.order-date')).toBeNull();
      expect(monthOrders().querySelectorAll('.hint')).toHaveLength(1);

      totalAs(records);
      await clickTotal();
      expect(orderSummaries()).toEqual(['Free shoes', '<b>Hat</b>']);
      expect(monthOrders().querySelector('.hint')).toBeNull();
    });

    it('stays open when a total fails, and closes once its year is gone', async () => {
      await mountWith(records);
      yearBar('2024年').click();
      monthBar(3).click();
      vi.mocked(totalPurchases).mockRejectedValueOnce(new Error('HTTP 500'));
      await clickTotal();
      expect(orderSummaries()).toEqual(['Old hat']);

      totalAs({ 2: records[2]! });
      await clickTotal();
      expect(monthlyHeading()).toBe('2026年の月別(¥ 2,500)');
      expect(monthOrders().hidden).toBe(true);

      monthBar(3).click();
      totalAs({});
      await clickTotal();
      expect(orderSummaries()).toEqual([]);
      expect(monthOrdersHeading()).toBeNull();
    });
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

  describe('the highlighted total and the image button', () => {
    const records: Record<string, PurchaseRecord> = {
      1: { amount: 1000, month: '2024-03', orderedAt: '2024-03-02 10:00:00', itemSummary: 'Old hat' },
      2: { amount: 2500, month: '2026-01', orderedAt: '2026-01-05 10:00:00', itemSummary: 'Secret coat' },
    };
    const IMAGE_URL_LIFETIME_MS = 60_000;
    const image = new Blob(['png']);

    async function mountTotaled(
      saved: Record<string, PurchaseRecord> = records,
      totaledAt: number | null = TOTALED_AT,
    ): Promise<void> {
      await purchaseRecordsItem.setValue(saved);
      await purchasesTotaledAtItem.setValue(totaledAt);
      unmount = mountPurchaseTotalPanel();
      await flush();
    }

    it.each([
      ['no order', {}, TOTALED_AT, '¥ 0', true],
      ['only free orders', { 1: { amount: 0, month: '2026-01' } }, TOTALED_AT, '¥ 0', false],
      ['no date', records, null, null, true],
      ['an unusable date', records, Number.MAX_VALUE, null, true],
    ])('fits a history with %s', async (_name, saved, totaledAt, amount, isSaveHidden) => {
      await mountTotaled(saved, totaledAt);
      expect(totalAmount()).toBe(amount);
      if (amount === null) expect(status().textContent).toBe('購入金額は未集計です');
      expect(saveButton().hidden).toBe(isSaveHidden);
      expect(shadow().querySelector<HTMLElement>('.charts')!.hidden).toBe(Object.keys(saved).length === 0);
    });

    it('allows no total until the remembered one is read, or its read has failed', async () => {
      let fail: (error: Error) => void = () => {};
      const read = vi
        .spyOn(purchaseRecordsItem, 'getValue')
        .mockReturnValueOnce(new Promise((_resolve, reject) => (fail = reject)));
      unmount = mountPurchaseTotalPanel();
      await flush();
      expect(status().textContent).toBe('');
      expect(totalButton().disabled).toBe(true);
      expect(saveButton().hidden).toBe(true);

      fail(new Error('Storage failed'));
      await flush();
      expect(status().textContent).toBe('集計に失敗しました。時間をおいて再度お試しください');
      expect(shadow().querySelector<HTMLElement>('.charts')!.hidden).toBe(true);
      expect(totalButton().disabled).toBe(false);
      read.mockRestore();
    });

    it('drops the old total at once when totaling starts, and does not bring it back after a failure', async () => {
      await mountTotaled();
      let fail: (error: Error) => void = () => {};
      vi.mocked(totalPurchases).mockReturnValueOnce(new Promise((_resolve, reject) => (fail = reject)));
      totalButton().click();
      expect(totalAmount()).toBeNull();
      expect(status().textContent).toBe('購入履歴を読み込み中… 1 ページ目');
      expect(saveButton().hidden).toBe(false);
      expect(saveButton().disabled).toBe(true);

      await flush();
      fail(new Error('HTTP 500'));
      await flush();
      yearBar('2024年').click();
      monthBar(3).click();
      expect(orderSummaries()).toEqual(['Old hat']);
      expect(totalAmount()).toBeNull();
      expect(saveButton().hidden).toBe(true);

      totalAs(records);
      await clickTotal();
      expect(totalAmount()).toBe('¥ 3,500');
      expect(saveButton().hidden).toBe(false);
      expect(saveButton().disabled).toBe(false);
    });

    describe('saving', () => {
      let clickedLinks: { href: string; download: string }[];
      let clickLink: ReturnType<typeof vi.spyOn>;
      let revoke: ReturnType<typeof vi.spyOn>;

      beforeEach(() => {
        clickedLinks = [];
        let urlCount = 0;
        vi.spyOn(URL, 'createObjectURL').mockImplementation(() => `blob:${++urlCount}`);
        revoke = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
        clickLink = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
          clickedLinks.push({ href: this.href, download: this.download });
        });
        vi.mocked(createPurchaseImageBlob).mockResolvedValue(image);
      });
      afterEach(() => {
        vi.useRealTimers();
        vi.restoreAllMocks();
      });

      const savedData = () => vi.mocked(createPurchaseImageBlob).mock.calls.map(([data]) => data);
      const dataOf = (selectedYear: number, months: Record<number, number>) => ({
        total: 3500,
        orderCount: 2,
        totaledAt: new Date(TOTALED_AT),
        years: [
          { year: 2024, total: 1000 },
          { year: 2025, total: 0 },
          { year: 2026, total: 2500 },
        ],
        selectedYear,
        months: Array.from({ length: 12 }, (_, index) => months[index + 1] ?? 0),
      });

      it('passes on only totals, whether or not a month is open', async () => {
        await mountTotaled();
        saveButton().click();
        await flush();
        monthBar(1).click();
        saveButton().click();
        await flush();
        const expected = dataOf(2026, { 1: 2500 });
        // Strict, so an order's details could not slip in as an extra key.
        expect(savedData()).toStrictEqual([expected, expected]);
        expect(clickedLinks.map(({ download }) => download)).toEqual(new Array(2).fill('booth-plus-purchases-2026.png'));
        expect(shadow().querySelector('a[download]')).toBeNull();
      });

      it('saves once per click, as things were when it was clicked', async () => {
        await mountTotaled();
        let finish: (blob: Blob) => void = () => {};
        vi.mocked(createPurchaseImageBlob).mockReturnValueOnce(new Promise((resolve) => (finish = resolve)));
        saveButton().click();
        saveButton().click();
        expect(totalButton().disabled).toBe(true);
        expect(totalAmount()).toBe('¥ 3,500');
        yearBar('2024年').click();
        finish(image);
        await flush();
        expect(clickedLinks.map(({ download }) => download)).toEqual(['booth-plus-purchases-2026.png']);
        expect(totalButton().disabled).toBe(false);

        saveButton().click();
        await flush();
        expect(savedData()).toStrictEqual([dataOf(2026, { 1: 2500 }), dataOf(2024, { 3: 1000 })]);
        expect(clickedLinks[1]!.download).toBe('booth-plus-purchases-2024.png');
      });

      it('explains a failure until the next attempt, and releases an unused URL', async () => {
        await mountTotaled();
        vi.mocked(createPurchaseImageBlob).mockRejectedValueOnce(new Error('No canvas'));
        saveButton().click();
        await flush();
        expect(saveError().textContent).toBe('画像を保存できませんでした。もう一度お試しください');
        expect(totalAmount()).toBe('¥ 3,500');

        clickLink.mockImplementationOnce(() => {
          throw new Error('Blocked');
        });
        saveButton().click();
        expect(saveError().textContent).toBe('');
        await flush();
        expect(saveError().textContent).not.toBe('');
        expect(revoke).toHaveBeenCalledExactlyOnceWith('blob:1');
        expect(shadow().querySelector('a[download]')).toBeNull();

        totalAs(records);
        await clickTotal();
        expect(saveError().textContent).toBe('');
        saveButton().click();
        await flush();
        expect(clickedLinks).toHaveLength(1);
      });

      it('releases each URL a minute after its download starts, or when unmounted', async () => {
        await mountTotaled();
        vi.useFakeTimers();
        const save = async () => {
          saveButton().click();
          await vi.advanceTimersByTimeAsync(0);
        };
        await save();
        await vi.advanceTimersByTimeAsync(IMAGE_URL_LIFETIME_MS - 1);
        expect(revoke).not.toHaveBeenCalled();
        await vi.advanceTimersByTimeAsync(1);
        expect(revoke.mock.calls).toEqual([['blob:1']]);

        await save();
        await save();
        unmount();
        expect(revoke.mock.calls).toEqual([['blob:1'], ['blob:2'], ['blob:3']]);
        expect(vi.getTimerCount()).toBe(0);
      });

      it('downloads nothing once unmounted', async () => {
        await mountTotaled();
        let finish: (blob: Blob) => void = () => {};
        vi.mocked(createPurchaseImageBlob).mockReturnValueOnce(new Promise((resolve) => (finish = resolve)));
        saveButton().click();
        unmount();
        finish(image);
        await flush();
        expect(URL.createObjectURL).not.toHaveBeenCalled();
        expect(clickedLinks).toEqual([]);
      });
    });
  });
});
