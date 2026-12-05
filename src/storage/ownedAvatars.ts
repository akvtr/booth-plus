import { shortenAvatarName } from '@/src/booth/avatarName';
import { parseItemId } from '@/src/booth/urls';
import {
  avatarDisplayNamesItem,
  avatarOrderItem,
  detectedAvatarsItem,
  manualAvatarsItem,
  type AvatarSummary,
} from './items';

export type DropPosition = 'before' | 'after';

export interface OwnedAvatar extends AvatarSummary {
  // Short name for badges and the menu; `name` keeps the full item title.
  displayName: string;
  isManual: boolean;
}

/**
 * Detected and manually added avatars without duplicates; a manual entry wins so it stays removable.
 * Display names come from the user's renames, else from the shortened item title.
 */
export function mergeOwnedAvatars(
  detected: readonly AvatarSummary[],
  manual: readonly AvatarSummary[],
  displayNames: Record<string, string> = {},
): OwnedAvatar[] {
  const manualIds = new Set(manual.map((avatar) => avatar.id));
  const withDisplayName = (avatar: AvatarSummary, isManual: boolean): OwnedAvatar => ({
    ...avatar,
    displayName: displayNames[String(avatar.id)] ?? shortenAvatarName(avatar.name),
    isManual,
  });
  return [
    ...manual.map((avatar) => withDisplayName(avatar, true)),
    ...detected.filter((avatar) => !manualIds.has(avatar.id)).map((avatar) => withDisplayName(avatar, false)),
  ];
}

/**
 * Puts avatars in the user's order. Avatars not arranged yet (newly synced or added) keep their
 * merged order after the arranged ones, so a new avatar never takes over existing badges.
 */
export function sortAvatars(avatars: readonly OwnedAvatar[], order: readonly number[]): OwnedAvatar[] {
  const rank = new Map(order.map((id, index) => [id, index]));
  const rankOf = (avatar: OwnedAvatar) => rank.get(avatar.id) ?? Number.POSITIVE_INFINITY;
  // Array.prototype.sort is stable, so unarranged avatars keep their relative order.
  return [...avatars].sort((first, second) => rankOf(first) - rankOf(second));
}

export async function loadOwnedAvatars(): Promise<OwnedAvatar[]> {
  const [detected, manual, displayNames, order] = await Promise.all([
    detectedAvatarsItem.getValue(),
    manualAvatarsItem.getValue(),
    avatarDisplayNamesItem.getValue(),
    avatarOrderItem.getValue(),
  ]);
  return sortAvatars(mergeOwnedAvatars(detected, manual, displayNames), order);
}

/** Returns the ids with `movedId` placed before or after `targetId`. */
export function moveAvatarId(
  ids: readonly number[],
  movedId: number,
  targetId: number,
  position: DropPosition,
): number[] {
  if (movedId === targetId) return [...ids];
  const others = ids.filter((id) => id !== movedId);
  const targetIndex = others.indexOf(targetId);
  if (targetIndex === -1) return [...ids];
  others.splice(position === 'before' ? targetIndex : targetIndex + 1, 0, movedId);
  return others;
}

/** Saves the order shown in the menu; it covers every current avatar, so stale ids drop out. */
export async function saveAvatarOrder(ids: readonly number[]): Promise<void> {
  await avatarOrderItem.setValue([...ids]);
}

/** Saves the user's name for an avatar; an empty name goes back to the automatic one. */
export async function renameAvatar(id: number, displayName: string): Promise<void> {
  const { [String(id)]: _previous, ...others } = await avatarDisplayNamesItem.getValue();
  const trimmed = displayName.trim();
  await avatarDisplayNamesItem.setValue(trimmed === '' ? others : { ...others, [id]: trimmed });
}

export async function addManualAvatar(avatar: AvatarSummary): Promise<void> {
  const avatars = await manualAvatarsItem.getValue();
  if (avatars.some((existing) => existing.id === avatar.id)) return;
  await manualAvatarsItem.setValue([...avatars, avatar]);
}

export async function removeManualAvatar(id: number): Promise<void> {
  const avatars = await manualAvatarsItem.getValue();
  await manualAvatarsItem.setValue(avatars.filter((avatar) => avatar.id !== id));
}

/** Reads an item id from a pasted item URL or a bare id. */
export function parseAvatarInput(input: string): number | null {
  const trimmed = input.trim();
  if (/^\d+$/.test(trimmed)) return Number(trimmed);
  return parseItemId(trimmed);
}
