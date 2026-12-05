import { expect, it, vi } from 'vitest';
import { AVATAR_CATEGORY_ID, ItemNotFoundError, type ItemJson } from '@/src/booth/itemJson';
import { checkOwnedAvatars } from '@/src/features/ownedItems/avatarDetection';
import { LIBRARY_REQUEST_INTERVAL_MS } from '@/src/features/ownedItems/librarySync';
import type { AvatarSummary } from '@/src/storage/items';
import { findUncheckedIds, listDetectedAvatars, mergeOwnedAvatars, parseAvatarInput } from '@/src/storage/ownedAvatars';

const CLOTHING_CATEGORY_ID = 209;

function item(id: number, categoryId: number, name: string): ItemJson {
  return { id, name, category: { id: categoryId, name: '' } } as ItemJson;
}

it('records avatars by category, marks deleted items, and leaves failures unchecked', async () => {
  const responses: Record<number, () => ItemJson> = {
    1: () => item(1, AVATAR_CATEGORY_ID, 'Plum'),
    2: () => item(2, CLOTHING_CATEGORY_ID, 'Dress'),
    3: () => {
      throw new ItemNotFoundError();
    },
    4: () => {
      throw new Error('network');
    },
  };
  const saved: [number, AvatarSummary | null][] = [];
  const wait = vi.fn(async () => {});
  const onProgress = vi.fn();

  await checkOwnedAvatars([1, 2, 3, 4], {
    fetchItem: async (id) => responses[id]!(),
    saveResult: async (id, result) => {
      saved.push([id, result]);
    },
    wait,
    onProgress,
  });

  expect(saved).toEqual([
    [1, { id: 1, name: 'Plum' }],
    [2, null],
    [3, null],
  ]);
  expect(wait).toHaveBeenCalledTimes(3);
  expect(wait).toHaveBeenCalledWith(LIBRARY_REQUEST_INTERVAL_MS);
  expect(onProgress).toHaveBeenLastCalledWith(4, 4);
});

it('finds unchecked owned items and lists avatars still owned', () => {
  const owned = { bought: [1, 2], gift: [3], free: [] };
  const results = { 1: { id: 1, name: 'Plum' }, 2: null, 9: { id: 9, name: 'Sold off' } };
  expect(findUncheckedIds(owned, results)).toEqual([3]);
  expect(listDetectedAvatars(owned, results)).toEqual([{ id: 1, name: 'Plum' }]);
});

it('reads an avatar id from a bare id or an item url', () => {
  expect(parseAvatarInput(' 7770415 ')).toBe(7770415);
  expect(parseAvatarInput('https://booth.pm/ja/items/7770415')).toBe(7770415);
  expect(parseAvatarInput('Plum')).toBeNull();
});

it('merges manual avatars over detected ones', () => {
  expect(mergeOwnedAvatars([{ id: 1, name: 'A' }, { id: 2, name: 'B' }], [{ id: 2, name: 'B2' }])).toEqual([
    { id: 2, name: 'B2', isManual: true },
    { id: 1, name: 'A', isManual: false },
  ]);
});
