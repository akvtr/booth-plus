import { ORDERS } from '@/src/booth/selectors';
import { orderDetailPath } from '@/src/booth/urls';
import { purchaseRecordsItem, purchasesTotaledAtItem, type PurchaseRecord } from '@/src/storage/items';
import { createBrandMark } from '@/src/ui/brandMark';
import { createShadowHost, element } from '@/src/ui/dom';
import { MESSAGES } from '@/src/ui/messages';
import { wait } from '@/src/wait';
import { renderBarChart } from './barChart';
import {
  fetchOrdersDocument,
  OrderPageFormatError,
  OrdersSignInRequiredError,
  totalPurchases,
} from './orderHistory';
import { monthlyTotals, ordersInMonth, sumAmounts, yearlyTotals, type PurchaseOrder } from './purchaseSummary';
import styles from './purchaseTotalPanel.css?inline';

const HOST_TAG = 'booth-plus-purchase-total';

function toValidDate(epochMilliseconds: number | null): Date | null {
  if (epochMilliseconds === null) return null;
  const date = new Date(epochMilliseconds);
  return Number.isNaN(date.getTime()) ? null : date;
}

function createOrderRow(order: PurchaseOrder, monthIndex: number): HTMLLIElement {
  const summary = order.itemSummary ?? MESSAGES.orderNumber(order.id);
  const row = element('li', { className: 'order' });
  if (order.orderedAt !== undefined) {
    const day = Number(order.orderedAt.slice(8, 10));
    row.append(element('span', { className: 'order-date', textContent: MESSAGES.orderDate(monthIndex, day) }));
  }
  row.append(
    element('span', { className: 'order-summary', textContent: summary }),
    element('span', { className: 'order-amount', textContent: MESSAGES.orderAmount(order.amount) }),
    element('a', {
      className: 'order-link',
      href: orderDetailPath(order.id),
      target: '_blank',
      rel: 'noopener',
      textContent: MESSAGES.orderDetails,
      ariaLabel: MESSAGES.orderDetailsOf(summary),
    }),
  );
  return row;
}

/** Shows the purchase total with yearly and monthly charts, the orders of a chosen month, and a button that totals the history again. */
export function mountPurchaseTotalPanel(): () => void {
  const { host, shadow } = createShadowHost(HOST_TAG, styles);
  const status = element('div', { className: 'status', ariaLive: 'polite', ariaAtomic: 'true' });
  const totalButton = element('button', {
    type: 'button',
    className: 'total-button',
    textContent: MESSAGES.totalPurchases,
  });
  const toolbar = element('div', { className: 'toolbar' }, [
    element('div', { className: 'summary' }, [element('span', { className: 'mark' }, [createBrandMark()]), status]),
    element('div', { className: 'actions' }, [totalButton]),
  ]);

  const yearlyChart = element('div', { className: 'chart' });
  const monthlyHeading = element('h3', { className: 'heading' });
  const monthlyChart = element('div', { className: 'chart' });
  // Stays in the page while no month is chosen, so screen readers announce the heading once it fills in.
  const monthOrdersAnnouncer = element('div', { ariaLive: 'polite' });
  const clearMonthButton = element('button', {
    type: 'button',
    className: 'clear-month',
    textContent: MESSAGES.clearMonth,
  });
  const monthOrdersHeader = element('div', { className: 'month-orders-header' }, [
    monthOrdersAnnouncer,
    clearMonthButton,
  ]);
  const monthOrders = element('div', { className: 'month-orders' });
  // Hidden until there is something to chart, so a failed first read leaves no empty headings.
  const charts = element('div', { className: 'charts', hidden: true }, [
    element('h3', { className: 'heading', textContent: MESSAGES.yearlyChartHeading }),
    element('p', { className: 'hint', textContent: MESSAGES.selectYearHint }),
    yearlyChart,
    monthlyHeading,
    element('p', { className: 'hint', textContent: MESSAGES.selectMonthHint }),
    monthlyChart,
    monthOrdersHeader,
    monthOrders,
  ]);
  const panel = element('div', { className: 'panel' }, [toolbar, charts]);
  shadow.append(panel);

  let selectedYear: number | null = null;
  let selectedMonthIndex: number | null = null;
  let recordsById: Readonly<Record<string, PurchaseRecord>> = {};

  function selectMonth(monthIndex: number | null): void {
    selectedMonthIndex = monthIndex;
    renderCharts();
  }

  function renderMonthOrders(): void {
    const isOpen = selectedYear !== null && selectedMonthIndex !== null;
    clearMonthButton.hidden = !isOpen;
    monthOrders.hidden = !isOpen;
    if (selectedYear === null || selectedMonthIndex === null) {
      monthOrdersAnnouncer.replaceChildren();
      monthOrders.replaceChildren();
      return;
    }
    const monthIndex = selectedMonthIndex;
    const orders = ordersInMonth(recordsById, selectedYear, monthIndex);
    monthOrdersAnnouncer.replaceChildren(
      element('h3', {
        className: 'heading',
        textContent: MESSAGES.monthOrdersHeading(selectedYear, monthIndex, orders.length, sumAmounts(orders)),
      }),
    );
    if (orders.length === 0) {
      monthOrders.replaceChildren(element('p', { className: 'hint', textContent: MESSAGES.noMonthOrders }));
      return;
    }
    monthOrders.replaceChildren(
      element('ul', { className: 'orders' }, orders.map((order) => createOrderRow(order, monthIndex))),
    );
    // Every total since item names were added saves the date, so only older records lack it.
    if (orders.some((order) => order.orderedAt === undefined)) {
      monthOrders.prepend(element('p', { className: 'hint', textContent: MESSAGES.totalAgainForItemNames }));
    }
  }

  function renderCharts(): void {
    const records = Object.values(recordsById);
    const years = yearlyTotals(records);
    charts.hidden = years.length === 0;
    if (years.length === 0) {
      selectedMonthIndex = null;
      renderMonthOrders();
      return;
    }
    // Defaults to the latest year, and keeps the user's pick across re-totals.
    if (selectedYear === null || !years.some(({ year }) => year === selectedYear)) {
      selectedYear = years[years.length - 1]!.year;
      selectedMonthIndex = null;
    }
    const selectedIndex = years.findIndex(({ year }) => year === selectedYear);
    renderBarChart(
      yearlyChart,
      years.map(({ year, total }) => ({ label: MESSAGES.yearLabel(year), value: total })),
      {
        selectedIndex,
        onSelect: (index) => {
          const { year } = years[index]!;
          if (year !== selectedYear) selectedMonthIndex = null;
          selectedYear = year;
          renderCharts();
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
      {
        selectedIndex: selectedMonthIndex ?? undefined,
        onSelect: (index) => selectMonth(index === selectedMonthIndex ? null : index),
      },
    );
    renderMonthOrders();
  }

  clearMonthButton.addEventListener('click', () => {
    const closedMonthIndex = selectedMonthIndex;
    selectMonth(null);
    // The button disappears, so the focus goes back to the bar that opened the orders.
    if (closedMonthIndex !== null) monthlyChart.querySelectorAll<HTMLElement>('.column')[closedMonthIndex]?.focus();
  });

  function showStatus(message: string): void {
    status.classList.remove('error');
    status.replaceChildren(message);
  }

  function showError(message: string): void {
    showStatus(message);
    status.classList.add('error');
  }

  async function showSummary(): Promise<void> {
    const [storedRecords, totaledAt] = await Promise.all([
      purchaseRecordsItem.getValue(),
      purchasesTotaledAtItem.getValue(),
    ]);
    recordsById = storedRecords;
    const shownTotaledAt = toValidDate(totaledAt);
    const records = Object.values(recordsById);
    renderCharts();
    if (shownTotaledAt === null) {
      showStatus(MESSAGES.purchasesNotTotaled);
      return;
    }
    status.classList.remove('error');
    // The spaces keep the parts apart when the status is read out.
    status.replaceChildren(
      element('div', { className: 'total' }, [
        element('span', { textContent: MESSAGES.purchaseTotalLabel }),
        ' ',
        element('strong', { className: 'total-amount', textContent: MESSAGES.orderAmount(sumAmounts(records)) }),
      ]),
      ' ',
      element('div', {
        className: 'total-details',
        textContent: MESSAGES.purchaseTotalDetails(records.length, shownTotaledAt),
      }),
    );
  }

  totalButton.addEventListener('click', async () => {
    totalButton.disabled = true;
    // Replaces the old total before anything is awaited, so it never passes for the new one.
    showStatus(MESSAGES.purchaseTotalListProgress(1));
    try {
      const records = await totalPurchases(
        {
          fetchDocument: fetchOrdersDocument,
          wait,
          onProgress: (progress) =>
            showStatus(
              progress.phase === 'list'
                ? MESSAGES.purchaseTotalListProgress(progress.page)
                : MESSAGES.purchaseTotalDetailProgress(progress.done, progress.total),
            ),
        },
        await purchaseRecordsItem.getValue(),
      );
      // Replaces the old records so orders cancelled since then drop out of the total.
      await purchaseRecordsItem.setValue(records);
      await purchasesTotaledAtItem.setValue(Date.now());
      await showSummary();
    } catch (error) {
      showError(
        error instanceof OrdersSignInRequiredError
          ? MESSAGES.purchaseTotalSignInRequired
          : error instanceof OrderPageFormatError
            ? MESSAGES.purchaseTotalFormatChanged
            : MESSAGES.purchaseTotalFailed,
      );
    } finally {
      totalButton.disabled = false;
    }
  });

  // Above the first order, below BOOTH's own filters; at the top when the history is empty.
  const firstOrder = document.querySelector(ORDERS.orderLink);
  if (firstOrder) firstOrder.before(host);
  else document.body.prepend(host);
  // Totaling waits for this, or a slow first read could overwrite the new total.
  totalButton.disabled = true;
  showSummary()
    .catch(() => showError(MESSAGES.purchaseTotalFailed))
    .finally(() => (totalButton.disabled = false));

  return () => host.remove();
}
