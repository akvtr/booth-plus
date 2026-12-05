import { ORDERS } from '@/src/booth/selectors';
import { purchaseRecordsItem, purchasesTotaledAtItem, type PurchaseRecord } from '@/src/storage/items';
import { MESSAGES } from '@/src/ui/messages';
import { renderBarChart } from './barChart';
import {
  fetchOrdersDocument,
  OrderPageFormatError,
  OrdersSignInRequiredError,
  totalPurchases,
} from './orderHistory';
import { monthlyTotals, sumAmounts, yearlyTotals } from './purchaseSummary';
import styles from './purchaseTotalPanel.css?inline';

const HOST_TAG = 'booth-plus-purchase-total';

const wait = (milliseconds: number) => new Promise<void>((resolve) => setTimeout(resolve, milliseconds));

function createElement(tagName: string, className: string): HTMLElement {
  const element = document.createElement(tagName);
  element.className = className;
  return element;
}

/** Shows the purchase total with yearly and monthly charts, and a button that totals the history again. */
export function mountPurchaseTotalPanel(): () => void {
  const host = document.createElement(HOST_TAG);
  const shadow = host.attachShadow({ mode: 'open' });
  const style = document.createElement('style');
  style.textContent = styles;
  const panel = createElement('div', 'panel');
  const bar = createElement('div', 'toolbar');
  const mark = createElement('span', 'mark');
  mark.textContent = MESSAGES.brandMark;
  const status = createElement('span', 'status');
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'total-button';
  button.textContent = MESSAGES.totalPurchases;
  bar.append(mark, status, button);

  const charts = createElement('div', 'charts');
  const yearlyHeading = createElement('h3', 'heading');
  yearlyHeading.textContent = MESSAGES.yearlyChartHeading;
  const yearlyHint = createElement('p', 'hint');
  yearlyHint.textContent = MESSAGES.selectYearHint;
  const yearlyChart = createElement('div', 'chart');
  const monthlyHeading = createElement('h3', 'heading');
  const monthlyChart = createElement('div', 'chart');
  charts.append(yearlyHeading, yearlyHint, yearlyChart, monthlyHeading, monthlyChart);
  panel.append(bar, charts);
  shadow.append(style, panel);

  let selectedYear: number | null = null;

  function renderCharts(records: readonly PurchaseRecord[]): void {
    const years = yearlyTotals(records);
    charts.hidden = years.length === 0;
    if (years.length === 0) return;
    // Defaults to the latest year, and keeps the user's pick across re-totals.
    if (selectedYear === null || !years.some(({ year }) => year === selectedYear)) {
      selectedYear = years[years.length - 1]!.year;
    }
    const selectedIndex = years.findIndex(({ year }) => year === selectedYear);
    renderBarChart(
      yearlyChart,
      years.map(({ year, total }) => ({ label: MESSAGES.yearLabel(year), value: total })),
      {
        selectedIndex,
        onSelect: (index) => {
          selectedYear = years[index]!.year;
          renderCharts(records);
        },
      },
    );
    monthlyHeading.textContent = MESSAGES.monthlyChartHeading(selectedYear, years[selectedIndex]!.total);
    renderBarChart(
      monthlyChart,
      monthlyTotals(records, selectedYear).map((total, monthIndex) => ({
        label: MESSAGES.monthLabel(monthIndex),
        value: total,
      })),
    );
  }

  async function showSummary(): Promise<void> {
    const [recordsById, totaledAt] = await Promise.all([
      purchaseRecordsItem.getValue(),
      purchasesTotaledAtItem.getValue(),
    ]);
    const records = Object.values(recordsById);
    status.classList.remove('error');
    status.textContent = MESSAGES.purchaseTotalSummary(
      sumAmounts(records),
      records.length,
      totaledAt === null ? null : new Date(totaledAt),
    );
    renderCharts(records);
  }

  button.addEventListener('click', async () => {
    button.disabled = true;
    status.classList.remove('error');
    try {
      const records = await totalPurchases(
        {
          fetchDocument: fetchOrdersDocument,
          wait,
          onProgress: (progress) => {
            status.textContent =
              progress.phase === 'list'
                ? MESSAGES.purchaseTotalListProgress(progress.page)
                : MESSAGES.purchaseTotalDetailProgress(progress.done, progress.total);
          },
        },
        await purchaseRecordsItem.getValue(),
      );
      // Replaces the old records so orders cancelled since then drop out of the total.
      await purchaseRecordsItem.setValue(records);
      await purchasesTotaledAtItem.setValue(Date.now());
      await showSummary();
    } catch (error) {
      status.classList.add('error');
      status.textContent =
        error instanceof OrdersSignInRequiredError
          ? MESSAGES.purchaseTotalSignInRequired
          : error instanceof OrderPageFormatError
            ? MESSAGES.purchaseTotalFormatChanged
            : MESSAGES.purchaseTotalFailed;
    } finally {
      button.disabled = false;
    }
  });

  // Above the first order, below BOOTH's own filters; at the top when the history is empty.
  const firstOrder = document.querySelector(ORDERS.orderLink);
  if (firstOrder) firstOrder.before(host);
  else document.body.prepend(host);
  void showSummary();

  return () => host.remove();
}
