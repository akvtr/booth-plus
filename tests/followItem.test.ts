import { expect, it } from 'vitest';
import type { WxtStorageItem } from 'wxt/utils/storage';
import { followItem } from '@/src/storage/followItem';

type Item = WxtStorageItem<string, Record<string, unknown>>;

/** An item whose first read resolves only when the test says so. */
function controlledItem() {
  let resolveRead: (value: string) => void = () => {};
  let watcher: ((value: string) => void) | null = null;
  const item = {
    getValue: () => new Promise<string>((resolve) => (resolveRead = resolve)),
    watch: (callback: (value: string) => void) => {
      watcher = callback;
      return () => (watcher = null);
    },
  } as unknown as Item;
  return {
    item,
    resolveRead: (value: string) => resolveRead(value),
    change: (value: string) => watcher?.(value),
    isWatched: () => watcher !== null,
  };
}

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

it('applies the stored value, then every change', async () => {
  const controlled = controlledItem();
  const applied: string[] = [];
  followItem(controlled.item, (value) => applied.push(value));

  controlled.resolveRead('stored');
  await flush();
  controlled.change('changed');
  expect(applied).toEqual(['stored', 'changed']);
});

it('drops a first read that resolves after a newer change', async () => {
  const controlled = controlledItem();
  const applied: string[] = [];
  followItem(controlled.item, (value) => applied.push(value));

  controlled.change('changed');
  controlled.resolveRead('stale');
  await flush();
  expect(applied).toEqual(['changed']);
});

it('stops watching when the returned function is called', () => {
  const controlled = controlledItem();
  const stop = followItem(controlled.item, () => {});
  stop();
  expect(controlled.isWatched()).toBe(false);
});
