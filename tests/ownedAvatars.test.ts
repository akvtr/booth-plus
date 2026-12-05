import { expect, it } from 'vitest';
import { mergeOwnedAvatars, parseAvatarInput } from '@/src/storage/ownedAvatars';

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
