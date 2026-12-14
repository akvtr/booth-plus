import { fetchItemJson, ItemNotFoundError } from '@/src/booth/itemJson';
import { getLanguage, itemPageUrl } from '@/src/booth/urls';
import {
  addManualAvatar,
  parseAvatarInput,
  removeManualAvatar,
  renameAvatar,
  type OwnedAvatar,
} from '@/src/storage/ownedAvatars';
import { element } from '@/src/ui/dom';
import { MESSAGES } from '@/src/ui/messages';
import { createAvatarReordering } from './avatarReordering';
import { errorMessage, externalLink, linkButton } from './controls';

const DRAG_HANDLE_MARK = '⋮⋮';

/** Returns a builder for the avatar section that remembers unfinished input and edits between renders. */
export function createAvatarSection(rerender: () => void): (avatars: readonly OwnedAvatar[]) => HTMLElement {
  let error = '';
  let draft = '';
  // The avatar whose name is being edited, so a re-render keeps the edit field open.
  let renamingAvatarId: number | null = null;
  const makeReorderable = createAvatarReordering();

  function setRenaming(avatarId: number | null): void {
    renamingAvatarId = avatarId;
    rerender();
  }

  function buildRenamingRow(avatar: OwnedAvatar): HTMLLIElement {
    const input = element('input', {
      type: 'text',
      value: avatar.displayName,
      placeholder: MESSAGES.renameAvatarPlaceholder,
      title: avatar.name,
    });
    input.addEventListener('keydown', (event) => {
      if (event.key !== 'Escape') return;
      // Cancel only the edit; the document-level handler would close the whole menu.
      event.stopPropagation();
      setRenaming(null);
    });
    const form = element('form', { className: 'avatar-form rename-form' }, [
      input,
      element('button', { type: 'submit', textContent: MESSAGES.saveAvatarName }),
    ]);
    form.addEventListener('submit', (event) => {
      event.preventDefault();
      void renameAvatar(avatar.id, input.value).then(() => setRenaming(null));
    });
    return element('li', {}, [form]);
  }

  function buildRow(avatar: OwnedAvatar, orderedIds: readonly number[]): HTMLLIElement {
    const handle = element('span', { className: 'drag-handle', textContent: DRAG_HANDLE_MARK });
    handle.setAttribute('aria-hidden', 'true');
    const link = externalLink({ href: itemPageUrl(avatar.id), title: avatar.name, textContent: avatar.displayName });
    // Otherwise dragging the name drags its URL instead of the row.
    link.draggable = false;
    const row = element('li', {}, [
      handle,
      link,
      element('span', { className: 'avatar-actions' }, [
        linkButton(MESSAGES.renameAvatar, () => setRenaming(avatar.id)),
        avatar.isManual
          ? linkButton(MESSAGES.removeAvatar, () => void removeManualAvatar(avatar.id))
          : element('span', { className: 'avatar-source', textContent: MESSAGES.detectedAvatarSource }),
      ]),
    ]);
    makeReorderable(row, avatar.id, orderedIds);
    return row;
  }

  async function addAvatarById(id: number): Promise<void> {
    try {
      const item = await fetchItemJson(id, getLanguage(location.pathname));
      error = '';
      draft = '';
      await addManualAvatar({ id, name: item.name });
    } catch (cause) {
      error = cause instanceof ItemNotFoundError ? MESSAGES.avatarNotFound : MESSAGES.avatarFetchFailed;
    }
    rerender();
  }

  function buildForm(): HTMLFormElement {
    const input = element('input', { type: 'text', placeholder: MESSAGES.avatarInputPlaceholder, value: draft });
    input.addEventListener('input', () => {
      draft = input.value;
    });
    const form = element('form', { className: 'avatar-form' }, [
      input,
      element('button', { type: 'submit', textContent: MESSAGES.addAvatar }),
    ]);
    form.addEventListener('submit', (event) => {
      event.preventDefault();
      if (input.value.trim() === '') return;
      const id = parseAvatarInput(input.value);
      if (id === null) {
        error = MESSAGES.invalidAvatarInput;
        rerender();
        return;
      }
      void addAvatarById(id);
    });
    return form;
  }

  function buildList(avatars: readonly OwnedAvatar[]): HTMLElement {
    if (avatars.length === 0) return element('p', { className: 'empty', textContent: MESSAGES.noOwnedAvatars });
    const orderedIds = avatars.map((avatar) => avatar.id);
    return element(
      'ul',
      { className: 'avatar-list' },
      avatars.map((avatar) =>
        avatar.id === renamingAvatarId ? buildRenamingRow(avatar) : buildRow(avatar, orderedIds),
      ),
    );
  }

  return (avatars) =>
    element('section', {}, [
      element('h3', { textContent: MESSAGES.ownedAvatarsHeading(avatars.length) }),
      buildForm(),
      ...errorMessage(error),
      buildList(avatars),
      element('p', { className: 'hint', textContent: MESSAGES.ownedAvatarsHint }),
      ...(avatars.length > 1 ? [element('p', { className: 'hint', textContent: MESSAGES.avatarOrderHint })] : []),
    ]);
}
