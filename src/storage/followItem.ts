import type { WxtStorageItem } from 'wxt/utils/storage';

/**
 * Calls apply with the item's stored value, then again on every change. A change seen by the
 * watcher before the first read resolves is newer than that read, so the read is then dropped.
 * Returns a function that stops watching.
 */
export function followItem<T>(item: WxtStorageItem<T, Record<string, unknown>>, apply: (value: T) => void): () => void {
  let changedBeforeRead = false;
  void item.getValue().then((value) => {
    if (!changedBeforeRead) apply(value);
  });
  return item.watch((value) => {
    changedBeforeRead = true;
    apply(value);
  });
}
