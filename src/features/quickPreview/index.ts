import type { ItemCard } from '@/src/booth/card';
import { ItemNotFoundError, type ItemJson } from '@/src/booth/itemJson';
import type { OwnedAvatar } from '@/src/storage/ownedAvatars';
import { MESSAGES } from '@/src/ui/messages';
import { createImageViewer } from './imageViewer';
import { buildPreviewContent, PREVIEW_TITLE_ID, type Gallery } from './previewContent';
import dialogStyles from './quickPreview.css?inline';
import './quickPreviewButton.css';
import type { SidePanel } from './sidePanel';

const HOST_TAG = 'booth-plus-quick-preview';
const CARD_CLASS = 'bp-preview-card';
const ANCHOR_CLASS = 'bp-preview-anchor';
const BUTTON_CLASS = 'bp-preview-button';
const OPEN_KEY = ' ';

export interface QuickPreviewOptions {
  fetchItem: (id: number) => Promise<ItemJson>;
  // Owned avatars the item supports, or null while that is not known yet.
  compatibleAvatarsFor: (itemId: number) => readonly OwnedAvatar[] | null;
  // Shows previews beside the list instead of in a dialog while it is shown.
  sidePanel?: SidePanel | null;
}

export interface QuickPreview {
  handleCard(card: ItemCard): void;
  dispose(): void;
}

function isTyping(target: EventTarget | null): boolean {
  return (
    target instanceof HTMLElement &&
    (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName))
  );
}

function previewIcon(): SVGSVGElement {
  const svgNamespace = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(svgNamespace, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  // An eye: the outline and the pupil, drawn on a 24px grid.
  for (const definition of ['M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z', 'M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z']) {
    const path = document.createElementNS(svgNamespace, 'path');
    path.setAttribute('d', definition);
    svg.append(path);
  }
  return svg;
}

/**
 * Shows an item's pictures, prices, tags and description without leaving the list: in the side panel
 * while there is one, otherwise in a modal.
 * It opens from a button on the thumbnail, or with Space while the pointer is over a card.
 */
export function createQuickPreview(options: QuickPreviewOptions): QuickPreview {
  // Kept for the page view: reopening a preview should not ask BOOTH again.
  const items = new Map<number, Promise<ItemJson>>();
  const imageViewer = createImageViewer();
  let hoveredCard: ItemCard | null = null;
  let dialog: { host: HTMLElement; backdrop: HTMLElement; body: HTMLElement; close: HTMLButtonElement } | null =
    null;
  let gallery: Gallery | null = null;
  // Increases on every open and close so a slow response for an earlier card is dropped.
  let openCount = 0;
  let focusBeforeOpen: Element | null = null;
  let overflowBeforeOpen = '';

  function loadItem(id: number): Promise<ItemJson> {
    let item = items.get(id);
    if (!item) {
      item = options.fetchItem(id);
      // Failures are not kept, so the next open tries again.
      item.catch(() => items.delete(id));
      items.set(id, item);
    }
    return item;
  }

  function ensureDialog(): NonNullable<typeof dialog> {
    if (dialog) return dialog;
    const host = document.createElement(HOST_TAG);
    const shadow = host.attachShadow({ mode: 'open' });
    const style = document.createElement('style');
    style.textContent = dialogStyles;
    const backdrop = document.createElement('div');
    backdrop.className = 'backdrop';
    backdrop.hidden = true;
    const panel = document.createElement('div');
    panel.className = 'dialog';
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-modal', 'true');
    panel.setAttribute('aria-labelledby', PREVIEW_TITLE_ID);
    const close = document.createElement('button');
    close.type = 'button';
    close.className = 'close';
    close.textContent = '×';
    close.setAttribute('aria-label', MESSAGES.closePreview);
    close.addEventListener('click', closePreview);
    const body = document.createElement('div');
    body.className = 'body';
    panel.append(close, body);
    backdrop.append(panel);
    // Only a click on the dimmed area itself closes; clicks inside the dialog bubble up to here too.
    backdrop.addEventListener('click', (event) => {
      if (event.target === backdrop) closePreview();
    });
    shadow.append(style, backdrop);
    document.body.append(host);
    dialog = { host, backdrop, body, close };
    return dialog;
  }

  function isOpen(): boolean {
    return dialog !== null && !dialog.backdrop.hidden;
  }

  function showMessage(body: HTMLElement, text: string): void {
    const message = document.createElement('p');
    message.className = 'message';
    message.textContent = text;
    body.replaceChildren(message);
    gallery = null;
  }

  /** Opens the dialog if it is closed and returns where the preview goes. */
  function openDialog(): HTMLElement {
    const { backdrop, body, close } = ensureDialog();
    if (!isOpen()) {
      focusBeforeOpen = document.activeElement;
      // The page behind would otherwise scroll along with the dialog's content.
      overflowBeforeOpen = document.documentElement.style.overflow;
      document.documentElement.style.overflow = 'hidden';
    }
    backdrop.hidden = false;
    close.focus();
    return body;
  }

  async function openPreview(card: ItemCard): Promise<void> {
    const sidePanel = options.sidePanel;
    const body = sidePanel?.isShown() ? sidePanel.body : openDialog();
    const request = ++openCount;
    showMessage(body, MESSAGES.previewLoading);

    try {
      const item = await loadItem(card.id);
      if (request !== openCount) return;
      const originals = item.images.map((image) => image.original);
      const content = buildPreviewContent(item, options.compatibleAvatarsFor(card.id), (index) =>
        // The preview follows the enlarged picture, so closing the viewer leaves it on the same one.
        imageViewer.open(originals, index, (shown) => content.gallery.show(shown)),
      );
      body.replaceChildren(content.root);
      gallery = content.gallery;
    } catch (error) {
      if (request !== openCount) return;
      showMessage(body, error instanceof ItemNotFoundError ? MESSAGES.previewNotFound : MESSAGES.previewFailed);
    }
  }

  function closePreview(): void {
    if (!dialog || !isOpen()) return;
    openCount++;
    dialog.backdrop.hidden = true;
    dialog.body.replaceChildren();
    gallery = null;
    document.documentElement.style.overflow = overflowBeforeOpen;
    if (focusBeforeOpen instanceof HTMLElement) focusBeforeOpen.focus();
    focusBeforeOpen = null;
  }

  /** Keeps Tab cycling inside the dialog so keyboard focus never lands on the page behind it. */
  function keepFocusInside(event: KeyboardEvent): void {
    const shadow = dialog?.host.shadowRoot;
    if (!shadow) return;
    const focusable = [...shadow.querySelectorAll<HTMLElement>('button, a[href]')];
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (!first || !last) return;
    const active = shadow.activeElement;
    if (event.shiftKey && (active === first || !active)) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && (active === last || !active)) {
      event.preventDefault();
      first.focus();
    }
  }

  const onKeydown = (event: KeyboardEvent) => {
    if (isOpen()) {
      if (event.key === 'Tab') keepFocusInside(event);
      else if (event.key === 'Escape') closePreview();
      else if (event.key === 'ArrowLeft') gallery?.step(-1);
      else if (event.key === 'ArrowRight') gallery?.step(1);
      return;
    }
    const hasModifier = event.ctrlKey || event.metaKey || event.altKey || event.shiftKey;
    if (hasModifier || isTyping(event.target)) return;
    if (gallery && options.sidePanel?.isShown()) {
      if (event.key === 'ArrowLeft') gallery.step(-1);
      else if (event.key === 'ArrowRight') gallery.step(1);
    }
    if (event.key !== OPEN_KEY || !hoveredCard) return;
    // Space would otherwise scroll the page.
    event.preventDefault();
    void openPreview(hoveredCard);
  };
  document.addEventListener('keydown', onKeydown);

  return {
    handleCard(card) {
      card.element.classList.add(CARD_CLASS);
      card.thumbnail.classList.add(ANCHOR_CLASS);
      const button = document.createElement('button');
      button.type = 'button';
      button.className = BUTTON_CLASS;
      button.title = MESSAGES.openPreview;
      button.setAttribute('aria-label', MESSAGES.openPreview);
      button.setAttribute('aria-haspopup', 'dialog');
      button.append(previewIcon());
      button.addEventListener('click', (event) => {
        // The thumbnail is a link to the item page; stay on the list instead.
        event.preventDefault();
        event.stopPropagation();
        void openPreview(card);
      });
      card.thumbnail.append(button);
      // The frame is the visible card box; some card roots are display:contents.
      card.frame.addEventListener('pointerenter', () => {
        hoveredCard = card;
      });
      card.frame.addEventListener('pointerleave', () => {
        if (hoveredCard === card) hoveredCard = null;
      });
    },
    dispose() {
      closePreview();
      document.removeEventListener('keydown', onKeydown);
      dialog?.host.remove();
      imageViewer.dispose();
      dialog = null;
    },
  };
}
