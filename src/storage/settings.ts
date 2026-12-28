import { settingsItem, type Settings } from './items';

let lastUpdate: Promise<void> = Promise.resolve();

/**
 * Changes some settings and keeps the rest. Updates run one after another on the stored value, so leaving
 * an input by clicking another setting saves both.
 */
export function updateSettings(change: (settings: Settings) => Partial<Settings>): Promise<void> {
  const update = lastUpdate.then(async () => {
    const settings = await settingsItem.getValue();
    await settingsItem.setValue({ ...settings, ...change(settings) });
  });
  // A failed update must not block the ones after it.
  lastUpdate = update.catch(() => {});
  return update;
}
