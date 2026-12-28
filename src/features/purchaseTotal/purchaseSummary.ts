import type { PurchaseRecord } from '@/src/storage/items';

const MONTHS_PER_YEAR = 12;

export interface YearTotal {
  year: number;
  total: number;
}

export interface PurchaseOrder extends PurchaseRecord {
  id: number;
}

const yearOf = (record: PurchaseRecord) => Number(record.month.slice(0, 4));
const monthIndexOf = (record: PurchaseRecord) => Number(record.month.slice(5, 7)) - 1;

export function sumAmounts(records: Iterable<PurchaseRecord>): number {
  let total = 0;
  for (const record of records) total += record.amount;
  return total;
}

/** Totals per year from the first purchase year to the last, including years without purchases. */
export function yearlyTotals(records: readonly PurchaseRecord[]): YearTotal[] {
  if (records.length === 0) return [];
  const years = records.map(yearOf);
  const firstYear = Math.min(...years);
  const lastYear = Math.max(...years);
  const totals: YearTotal[] = [];
  for (let year = firstYear; year <= lastYear; year++) totals.push({ year, total: 0 });
  for (const record of records) totals[yearOf(record) - firstYear]!.total += record.amount;
  return totals;
}

/** Twelve totals, January first, for one year. */
export function monthlyTotals(records: readonly PurchaseRecord[], year: number): number[] {
  const totals = new Array<number>(MONTHS_PER_YEAR).fill(0);
  for (const record of records) {
    if (yearOf(record) === year) totals[monthIndexOf(record)]! += record.amount;
  }
  return totals;
}

/** The orders of one month, newest first; orders without a known date come last. */
export function ordersInMonth(
  recordsById: Readonly<Record<string, PurchaseRecord>>,
  year: number,
  monthIndex: number,
): PurchaseOrder[] {
  return Object.entries(recordsById)
    .filter(([, record]) => yearOf(record) === year && monthIndexOf(record) === monthIndex)
    .map(([id, record]) => ({ ...record, id: Number(id) }))
    .sort((a, b) => {
      const dateA = a.orderedAt ?? '';
      const dateB = b.orderedAt ?? '';
      if (dateA === dateB) return b.id - a.id;
      return dateA < dateB ? 1 : -1;
    });
}
