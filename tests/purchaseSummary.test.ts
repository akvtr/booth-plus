import { expect, it } from 'vitest';
import { monthlyTotals, ordersInMonth, sumAmounts, yearlyTotals } from '@/src/features/purchaseTotal/purchaseSummary';

const records = [
  { amount: 500, month: '2024-02' },
  { amount: 1200, month: '2026-12' },
  { amount: 300, month: '2026-12' },
  { amount: 100, month: '2026-01' },
];

it('sums every amount', () => {
  expect(sumAmounts(records)).toBe(2100);
});

it('totals each year, keeping years without purchases', () => {
  expect(yearlyTotals(records)).toEqual([
    { year: 2024, total: 500 },
    { year: 2025, total: 0 },
    { year: 2026, total: 1600 },
  ]);
  expect(yearlyTotals([])).toEqual([]);
});

it('totals each month of one year', () => {
  expect(monthlyTotals(records, 2026)).toEqual([100, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1500]);
});

it('lists the orders of one month, newest first and undated ones last', () => {
  const recordsById = {
    1: { amount: 100, month: '2026-01', orderedAt: '2026-01-31 23:59:59' },
    2: { amount: 0, month: '2026-12', orderedAt: '2026-12-01 00:00:00' },
    3: { amount: 300, month: '2026-12' },
    4: { amount: 400, month: '2026-12' },
    5: { amount: 500, month: '2026-12', orderedAt: '2026-12-31 08:00:00' },
    6: { amount: 600, month: '2025-12', orderedAt: '2025-12-31 08:00:00' },
  };
  expect(ordersInMonth(recordsById, 2026, 11).map(({ id }) => id)).toEqual([5, 2, 4, 3]);
  expect(ordersInMonth(recordsById, 2026, 0).map(({ id }) => id)).toEqual([1]);
  expect(ordersInMonth(recordsById, 2026, 5)).toEqual([]);
});
