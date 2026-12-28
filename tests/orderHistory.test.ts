import { describe, expect, it, vi } from 'vitest';
import {
  extractOrders,
  ORDER_REQUEST_INTERVAL_MS,
  OrderPageFormatError,
  parsePaymentAmount,
  totalPurchases,
} from '@/src/features/purchaseTotal/orderHistory';

interface OrderFixture {
  id: number;
  state: string;
  createdAt: string;
}

// Mirrors one entry of accounts.booth.pm/orders as observed on 2026-12-05.
function ordersPage(orders: OrderFixture[], hasNext: boolean): Document {
  const entries = orders
    .map(
      ({ id, state, createdAt }) => `
        <a class="nav-reverse" href="/orders/${id}">
          <div class="sheet"><div class="flex-1 pl-16">
            <div class="badge order-state ${state}">${state}</div>
            <div class="u-tpg-caption1">Item ${id}</div>
            <div class="u-tpg-caption2">Created At: ${createdAt}</div>
          </div></div>
        </a>`,
    )
    .join('');
  const pager = hasNext ? '<div class="pager"><a rel="next" href="/orders?page=2">2</a></div>' : '';
  return new DOMParser().parseFromString(`<div class="l-orders-index">${entries}${pager}</div>`, 'text/html');
}

function orderDetailPage(amountText: string): Document {
  return new DOMParser().parseFromString(
    `<div class="l-row">
      <div class="l-col-pc-3">Created At</div><div class="l-col-pc-9">2026/12/05 12:50:27</div>
      <div class="l-col-pc-3">Order Number</div><div class="l-col-pc-9">91887881</div>
      <div class="l-col-pc-3">Payment type</div><div class="l-col-pc-9">PayPal</div>
      <div class="l-col-pc-3">Amount of Customer Payment</div><div class="l-col-pc-9">${amountText}</div>
    </div>`,
    'text/html',
  );
}

describe('extractOrders', () => {
  it('reads id, date, item name and whether the order was paid', () => {
    const page = ordersPage(
      [
        { id: 3, state: 'completed', createdAt: '2026/12/05 12:50:27' },
        { id: 2, state: 'paid', createdAt: '2026/03/01 00:00:00' },
        { id: 1, state: 'cancelled', createdAt: '2025/11/26 19:47:47' },
      ],
      false,
    );
    expect(extractOrders(page)).toEqual([
      { id: 3, isCounted: true, month: '2026-12', orderedAt: '2026-12-05 12:50:27', itemSummary: 'Item 3' },
      { id: 2, isCounted: true, month: '2026-03', orderedAt: '2026-03-01 00:00:00', itemSummary: 'Item 2' },
      { id: 1, isCounted: false, month: '2025-11', orderedAt: '2025-11-26 19:47:47', itemSummary: 'Item 1' },
    ]);
  });

  it('joins several item names and pads the date', () => {
    const page = ordersPage([{ id: 1, state: 'paid', createdAt: '2026/1/2 3:04:05' }], false);
    page.querySelector('.u-tpg-caption1')!.insertAdjacentHTML(
      'afterend',
      '<div class="u-tpg-caption1">\n  Another\n  item </div>',
    );
    expect(extractOrders(page)[0]).toMatchObject({
      month: '2026-01',
      orderedAt: '2026-01-02 03:04:05',
      itemSummary: 'Item 1 / Another item',
    });
  });

  it('still reads an order without an item name', () => {
    const page = ordersPage([{ id: 1, state: 'paid', createdAt: '2026/12/05 12:50:27' }], false);
    page.querySelector('.u-tpg-caption1')!.remove();
    const [order] = extractOrders(page);
    expect(order!.month).toBe('2026-12');
    expect(order!.itemSummary).toBeUndefined();
  });

  it('fails loudly when an order has no readable date', () => {
    expect(() => extractOrders(ordersPage([{ id: 1, state: 'completed', createdAt: '' }], false))).toThrow(
      OrderPageFormatError,
    );
  });
});

describe('parsePaymentAmount', () => {
  it.each([
    ['1,500 JPY', 1500],
    ['¥ 1,500', 1500],
    ['200 JPY', 200],
  ])('reads %s', (text, amount) => {
    expect(parsePaymentAmount(orderDetailPage(text))).toBe(amount);
  });

  it('skips the order number, which has no currency', () => {
    expect(parsePaymentAmount(orderDetailPage('unknown'))).toBeNull();
  });
});

describe('totalPurchases', () => {
  it('walks every page and fetches only paid orders it has no amount for', async () => {
    const pages: Record<string, Document> = {
      '/orders?page=1': ordersPage(
        [
          { id: 3, state: 'completed', createdAt: '2026/12/05 12:50:27' },
          { id: 2, state: 'cancelled', createdAt: '2026/11/01 00:00:00' },
        ],
        true,
      ),
      '/orders?page=2': ordersPage([{ id: 1, state: 'completed', createdAt: '2025/01/02 00:00:00' }], false),
      '/orders/3': orderDetailPage('¥ 1,200'),
    };
    const fetchDocument = vi.fn(async (path: string) => {
      const page = pages[path];
      if (!page) throw new Error(`unexpected ${path}`);
      return page;
    });
    const wait = vi.fn(async () => {});

    const records = await totalPurchases({ fetchDocument, wait }, { 1: { amount: 500, month: '2025-01' } });

    // Order 1 was saved without details, which come from the list and not from another request.
    expect(records).toEqual({
      1: { amount: 500, month: '2025-01', orderedAt: '2025-01-02 00:00:00', itemSummary: 'Item 1' },
      3: { amount: 1200, month: '2026-12', orderedAt: '2026-12-05 12:50:27', itemSummary: 'Item 3' },
    });
    expect(fetchDocument.mock.calls.map(([path]) => path)).toEqual(Object.keys(pages));
    expect(wait).toHaveBeenCalledTimes(2);
    expect(wait).toHaveBeenCalledWith(ORDER_REQUEST_INTERVAL_MS);
  });

  it('drops a remembered order that is no longer paid', async () => {
    const records = await totalPurchases(
      {
        fetchDocument: async () => ordersPage([{ id: 1, state: 'cancelled', createdAt: '2025/01/02 00:00:00' }], false),
        wait: async () => {},
      },
      { 1: { amount: 500, month: '2025-01' } },
    );
    expect(records).toEqual({});
  });

  it('fails when a detail page has no payment amount', async () => {
    const pages: Record<string, Document> = {
      '/orders?page=1': ordersPage([{ id: 1, state: 'completed', createdAt: '2025/01/02 00:00:00' }], false),
      '/orders/1': orderDetailPage('unknown'),
    };
    await expect(
      totalPurchases({ fetchDocument: async (path) => pages[path]!, wait: async () => {} }, {}),
    ).rejects.toBeInstanceOf(OrderPageFormatError);
  });
});

it('treats a redirect away from the orders page as signed out', async () => {
  const { fetchOrdersDocument, OrdersSignInRequiredError } = await import(
    '@/src/features/purchaseTotal/orderHistory'
  );
  const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue({
    ok: true,
    url: 'https://accounts.booth.pm/users/sign_in',
    text: async () => '<html></html>',
  } as Response);
  await expect(fetchOrdersDocument('/orders?page=1')).rejects.toBeInstanceOf(OrdersSignInRequiredError);
  fetchMock.mockRestore();
});
