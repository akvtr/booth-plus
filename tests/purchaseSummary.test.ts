import { expect, it } from 'vitest';
import { monthlyTotals, sumAmounts, yearlyTotals } from '@/src/features/purchaseTotal/purchaseSummary';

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
