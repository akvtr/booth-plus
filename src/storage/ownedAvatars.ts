import type { AvatarSummary, OwnedItems } from './items';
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
