import { parseItemId } from '@/src/booth/urls';
import { manualAvatarsItem, type AvatarSummary, type OwnedItems } from './items';
import { indexOwnedItems } from './ownedItems';

/** Owned items not yet checked for being an avatar. */
export function findUncheckedIds(owned: OwnedItems, checkResults: Record<string, AvatarSummary | null>): number[] {
  return [...indexOwnedItems(owned).keys()].filter((id) => !(String(id) in checkResults));
}

/** Avatars among the owned items; check results of items no longer owned are ignored. */
export function listDetectedAvatars(
  owned: OwnedItems,
  checkResults: Record<string, AvatarSummary | null>,
): AvatarSummary[] {
  return [...indexOwnedItems(owned).keys()]
    .map((id) => checkResults[String(id)])
    .filter((result): result is AvatarSummary => result !== null && result !== undefined);
}

export interface OwnedAvatar extends AvatarSummary {
  isManual: boolean;
}

/** Detected and manually added avatars without duplicates; a manual entry wins so it stays removable. */
export function mergeOwnedAvatars(detected: readonly AvatarSummary[], manual: readonly AvatarSummary[]): OwnedAvatar[] {
  const manualIds = new Set(manual.map((avatar) => avatar.id));
  return [
    ...manual.map((avatar) => ({ ...avatar, isManual: true })),
    ...detected.filter((avatar) => !manualIds.has(avatar.id)).map((avatar) => ({ ...avatar, isManual: false })),
  ];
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
