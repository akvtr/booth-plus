import { ORDERS } from '@/src/booth/selectors';
import type { PurchaseRecord } from '@/src/storage/items';

export const ORDERS_PATH = '/orders';

// Waited after each response, one request at a time: about 4 requests a second, since every order
// needs its own detail page and BOOTH answers each in well under 200 ms (observed 2026-12-05).
export const ORDER_REQUEST_INTERVAL_MS = 150;

// Guards against an endless loop if BOOTH's pager ever links back to itself.
const MAX_ORDER_PAGES = 500;

// Unpaid and cancelled orders cost the buyer nothing.
const COUNTED_ORDER_STATES: readonly string[] = ['paid', 'completed'];

const ORDER_ID_PATTERN = /^\/orders\/(\d+)/;
const ORDER_DATE_PATTERN = /(\d{4})\/(\d{1,2})\/\d{1,2}/;
// "200 JPY" in English, "¥ 200" in Japanese.
const PAYMENT_AMOUNT_PATTERN = /[¥￥]\s*([\d,]+)|([\d,]+)\s*(?:JPY|円)/;

export interface OrderSummary {
  id: number;
  isCounted: boolean;
  month: string;
}

/** Thrown when BOOTH's pages no longer look as expected, so a total is never silently short. */
export class OrderPageFormatError extends Error {}

export class OrdersSignInRequiredError extends Error {}

function parseMonth(text: string): string | null {
  const match = ORDER_DATE_PATTERN.exec(text);
  return match ? `${match[1]}-${match[2]!.padStart(2, '0')}` : null;
}

export function extractOrders(root: ParentNode): OrderSummary[] {
  const orders: OrderSummary[] = [];
  for (const link of root.querySelectorAll<HTMLAnchorElement>(ORDERS.orderLink)) {
    const idMatch = ORDER_ID_PATTERN.exec(link.getAttribute('href') ?? '');
    if (!idMatch) continue;
    const month = parseMonth(link.querySelector(ORDERS.orderCreatedAt)?.textContent ?? '');
    const stateElement = link.querySelector(ORDERS.orderState);
    if (month === null || !stateElement) throw new OrderPageFormatError(`Unreadable order ${idMatch[1]}`);
    orders.push({
      id: Number(idMatch[1]),
      isCounted: COUNTED_ORDER_STATES.some((state) => stateElement.classList.contains(state)),
      month,
    });
  }
  return orders;
}

/** The payment amount on an order detail page: the only summary value written with a currency. */
export function parsePaymentAmount(root: ParentNode): number | null {
  for (const cell of root.querySelectorAll(ORDERS.detailValueCell)) {
    const match = PAYMENT_AMOUNT_PATTERN.exec(cell.textContent ?? '');
    if (match) return Number((match[1] ?? match[2])!.replaceAll(',', ''));
  }
  return null;
}

export type PurchaseTotalProgress =
  | { phase: 'list'; page: number }
  | { phase: 'detail'; done: number; total: number };

export interface PurchaseTotalDependencies {
  fetchDocument: (path: string) => Promise<Document>;
  wait: (milliseconds: number) => Promise<void>;
  onProgress?: (progress: PurchaseTotalProgress) => void;
}

/**
 * Reads every page of the purchase history, then the detail page of each counted order
 * missing from previousRecords, and returns the records of all counted orders.
 */
export async function totalPurchases(
  dependencies: PurchaseTotalDependencies,
  previousRecords: Readonly<Record<string, PurchaseRecord>>,
): Promise<Record<string, PurchaseRecord>> {
  let isFirstRequest = true;
  async function fetchPaced(path: string): Promise<Document> {
    if (!isFirstRequest) await dependencies.wait(ORDER_REQUEST_INTERVAL_MS);
    isFirstRequest = false;
    return dependencies.fetchDocument(path);
  }

  const counted = new Map<number, OrderSummary>();
  for (let page = 1; page <= MAX_ORDER_PAGES; page++) {
    dependencies.onProgress?.({ phase: 'list', page });
    const document = await fetchPaced(`${ORDERS_PATH}?page=${page}`);
    const orders = extractOrders(document);
    for (const order of orders) if (order.isCounted) counted.set(order.id, order);
    if (orders.length === 0 || !document.querySelector(ORDERS.nextPageLink)) break;
  }

  const records: Record<string, PurchaseRecord> = {};
  const missing: OrderSummary[] = [];
  for (const order of counted.values()) {
    const previous = previousRecords[order.id];
    if (previous) records[order.id] = { amount: previous.amount, month: order.month };
    else missing.push(order);
  }

  for (const [index, order] of missing.entries()) {
    dependencies.onProgress?.({ phase: 'detail', done: index, total: missing.length });
    const amount = parsePaymentAmount(await fetchPaced(`${ORDERS_PATH}/${order.id}`));
    if (amount === null) throw new OrderPageFormatError(`No payment amount on order ${order.id}`);
    records[order.id] = { amount, month: order.month };
  }
  return records;
}

export async function fetchOrdersDocument(path: string): Promise<Document> {
  const response = await fetch(path, { credentials: 'include' });
  if (!response.ok) throw new Error(`Failed to load ${path}: HTTP ${response.status}`);
  // A signed-out session redirects to the sign-in page, which would look like an empty history.
  if (!new URL(response.url).pathname.startsWith(ORDERS_PATH)) throw new OrdersSignInRequiredError();
  return new DOMParser().parseFromString(await response.text(), 'text/html');
}
