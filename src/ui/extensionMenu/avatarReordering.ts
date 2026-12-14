import { moveAvatarId, saveAvatarOrder, type DropPosition } from '@/src/storage/ownedAvatars';

const DRAGGING_CLASS = 'dragging';
const DROP_BEFORE_CLASS = 'drop-before';
const DROP_AFTER_CLASS = 'drop-after';

function dropPositionAt(row: HTMLElement, clientY: number): DropPosition {
  const rect = row.getBoundingClientRect();
  return clientY < rect.top + rect.height / 2 ? 'before' : 'after';
}

function clearDropIndicators(row: HTMLElement): void {
  row.classList.remove(DROP_BEFORE_CLASS, DROP_AFTER_CLASS);
}

/** Returns a function that lets an avatar's row be dragged onto another to change the badge priority. */
export function createAvatarReordering(): (
  row: HTMLLIElement,
  avatarId: number,
  orderedIds: readonly number[],
) => void {
  // Drag data cannot be read during dragover, so the dragged avatar is tracked here.
  let draggedAvatarId: number | null = null;

  return (row, avatarId, orderedIds) => {
    row.draggable = true;
    row.addEventListener('dragstart', (event) => {
      draggedAvatarId = avatarId;
      // Firefox starts a drag only when some data is set.
      event.dataTransfer?.setData('text/plain', String(avatarId));
      if (event.dataTransfer) event.dataTransfer.effectAllowed = 'move';
      row.classList.add(DRAGGING_CLASS);
    });
    row.addEventListener('dragend', () => {
      draggedAvatarId = null;
      row.classList.remove(DRAGGING_CLASS);
      row.parentElement?.querySelectorAll<HTMLElement>('li').forEach(clearDropIndicators);
    });
    row.addEventListener('dragover', (event) => {
      if (draggedAvatarId === null || draggedAvatarId === avatarId) return;
      // Accepting the drop requires cancelling dragover.
      event.preventDefault();
      if (event.dataTransfer) event.dataTransfer.dropEffect = 'move';
      const position = dropPositionAt(row, event.clientY);
      row.classList.toggle(DROP_BEFORE_CLASS, position === 'before');
      row.classList.toggle(DROP_AFTER_CLASS, position === 'after');
    });
    row.addEventListener('dragleave', () => clearDropIndicators(row));
    row.addEventListener('drop', (event) => {
      event.preventDefault();
      clearDropIndicators(row);
      if (draggedAvatarId === null) return;
      const nextIds = moveAvatarId(orderedIds, draggedAvatarId, avatarId, dropPositionAt(row, event.clientY));
      void saveAvatarOrder(nextIds);
    });
  };
}
