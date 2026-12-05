import { shortenAvatarName } from '@/src/booth/avatarName';
import { parseItemId } from '@/src/booth/urls';
import { avatarDisplayNamesItem, detectedAvatarsItem, manualAvatarsItem, type AvatarSummary } from './items';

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

export async function loadOwnedAvatars(): Promise<OwnedAvatar[]> {
  const [detected, manual, displayNames] = await Promise.all([
    detectedAvatarsItem.getValue(),
    manualAvatarsItem.getValue(),
    avatarDisplayNamesItem.getValue(),
  ]);
  return mergeOwnedAvatars(detected, manual, displayNames);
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
