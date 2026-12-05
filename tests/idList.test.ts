import { expect, it } from 'vitest';
import { mergeIds, touchRecentId } from '@/src/storage/idList';

it('touchRecentId moves id to the end and caps size', () => {
  expect(touchRecentId([1, 2, 3], 1, 3)).toEqual([2, 3, 1]);
  expect(touchRecentId([1, 2, 3], 4, 3)).toEqual([2, 3, 4]);
});

it('mergeIds keeps order and removes duplicates', () => {
  expect(mergeIds([3, 1], [1, 2])).toEqual([3, 1, 2]);
});
