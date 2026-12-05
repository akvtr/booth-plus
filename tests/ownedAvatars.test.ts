import { beforeEach, expect, it } from 'vitest';
import { fakeBrowser } from 'wxt/testing/fake-browser';
import { avatarDisplayNamesItem, manualAvatarsItem } from '@/src/storage/items';
import {
  loadOwnedAvatars,
  mergeOwnedAvatars,
  moveAvatarId,
  parseAvatarInput,
  renameAvatar,
  saveAvatarOrder,
  sortAvatars,
} from '@/src/storage/ownedAvatars';

beforeEach(() => fakeBrowser.reset());

it('reads an avatar id from a bare id or an item url', () => {
  expect(parseAvatarInput(' 7770415 ')).toBe(7770415);
  expect(parseAvatarInput('https://booth.pm/ja/items/7770415')).toBe(7770415);
  expect(parseAvatarInput('Plum')).toBeNull();
});

it('merges manual avatars over detected ones', () => {
  expect(mergeOwnedAvatars([{ id: 1, name: 'A' }, { id: 2, name: 'B' }], [{ id: 2, name: 'B2' }])).toEqual([
    { id: 2, name: 'B2', displayName: 'B2', isManual: true },
    { id: 1, name: 'A', displayName: 'A', isManual: false },
  ]);
});

it('shows renamed avatars by their new name and others by the shortened title', () => {
  const detected = [
    { id: 1, name: 'オリジナル3Dモデル「しなの」' },
    { id: 2, name: 'プラム -Plum- / オリジナル3Dモデル' },
  ];
  expect(mergeOwnedAvatars(detected, [], { 2: 'ぷらむ' }).map((avatar) => avatar.displayName)).toEqual([
    'しなの',
    'ぷらむ',
  ]);
});

it('saves a rename and clears it with an empty name', async () => {
  await renameAvatar(1, ' しなの ');
  expect(await avatarDisplayNamesItem.getValue()).toEqual({ 1: 'しなの' });
  await renameAvatar(1, '  ');
  expect(await avatarDisplayNamesItem.getValue()).toEqual({});
});

it('orders avatars by the saved order and keeps unarranged ones after it', () => {
  const avatars = mergeOwnedAvatars([1, 2, 3, 4].map((id) => ({ id, name: `A${id}` })), []);
  expect(sortAvatars(avatars, [3, 1]).map((avatar) => avatar.id)).toEqual([3, 1, 2, 4]);
});

it('moves an avatar before or after another', () => {
  expect(moveAvatarId([1, 2, 3, 4], 4, 2, 'before')).toEqual([1, 4, 2, 3]);
  expect(moveAvatarId([1, 2, 3, 4], 1, 3, 'after')).toEqual([2, 3, 1, 4]);
  expect(moveAvatarId([1, 2, 3], 2, 2, 'after')).toEqual([1, 2, 3]);
});

it('loads avatars in the saved order', async () => {
  await manualAvatarsItem.setValue([1, 2, 3].map((id) => ({ id, name: `A${id}` })));
  await saveAvatarOrder([2, 3, 1]);
  expect((await loadOwnedAvatars()).map((avatar) => avatar.id)).toEqual([2, 3, 1]);
});
