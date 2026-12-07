import { createShadowHost, svgIcon } from '@/src/ui/dom';
import { CLOSE_ICON_PATHS, LINE_ICON_VIEW_BOX, NEXT_ICON_PATHS, PREVIOUS_ICON_PATHS } from '@/src/ui/icons';
import { MESSAGES } from '@/src/ui/messages';
import styles from './imageViewer.css?inline';

const HOST_TAG = 'booth-plus-image-viewer';

export interface ImageViewer {
  /** Shows sources[index] over the whole window; onShow hears every picture shown, so the caller can follow along. */
  open(sources: readonly string[], index: number, onShow: (index: number) => void): void;
  isOpen(): boolean;
  dispose(): void;
}

interface View {
  host: HTMLElement;
  backdrop: HTMLElement;
  image: HTMLImageElement;
  position: HTMLElement;
  arrows: HTMLButtonElement[];
  close: HTMLButtonElement;
}

/** The focused element, looking inside shadow roots such as the preview's. */
function deepActiveElement(): Element | null {
  let active = document.activeElement;
  while (active?.shadowRoot?.activeElement) active = active.shadowRoot.activeElement;
  return active;
}

/** Enlarges a picture to fit the window, as BOOTH's item page does, with arrows to the other pictures. */
export function createImageViewer(): ImageViewer {
  let view: View | null = null;
  let sources: readonly string[] = [];
  let current = 0;
  let onShow: (index: number) => void = () => {};
  let focusBeforeOpen: Element | null = null;
  let overflowBeforeOpen = '';

  function show(index: number): void {
    if (!view || sources.length === 0) return;
    current = (index + sources.length) % sources.length;
    view.image.src = sources[current]!;
    view.position.textContent = MESSAGES.imagePosition(current + 1, sources.length);
    onShow(current);
  }

  function ensureView(): View {
    if (view) return view;
    const { host, shadow } = createShadowHost(HOST_TAG, styles);
    const backdrop = document.createElement('div');
    backdrop.className = 'backdrop';
    backdrop.hidden = true;
    backdrop.setAttribute('role', 'dialog');
    backdrop.setAttribute('aria-modal', 'true');
    backdrop.setAttribute('aria-label', MESSAGES.zoomImage);
    const image = document.createElement('img');
    image.className = 'image';
    image.alt = '';
    const button = (className: string, label: string, iconPaths: readonly string[], onClick: () => void) => {
      const created = document.createElement('button');
      created.type = 'button';
      created.className = className;
      created.append(svgIcon(LINE_ICON_VIEW_BOX, iconPaths));
      created.setAttribute('aria-label', label);
      created.addEventListener('click', onClick);
      return created;
    };
    const arrows = [
      button('arrow previous', MESSAGES.previousImage, PREVIOUS_ICON_PATHS, () => show(current - 1)),
      button('arrow next', MESSAGES.nextImage, NEXT_ICON_PATHS, () => show(current + 1)),
    ];
    const close = button('close', MESSAGES.closeImageViewer, CLOSE_ICON_PATHS, closeViewer);
    const position = document.createElement('span');
    position.className = 'position';
    // Only a click beside the picture closes; clicks on the controls bubble up to here too.
    backdrop.addEventListener('click', (event) => {
      if (event.target === backdrop) closeViewer();
    });
    backdrop.append(image, ...arrows, position, close);
    shadow.append(backdrop);
    document.body.append(host);
    view = { host, backdrop, image, position, arrows, close };
    return view;
  }

  function isOpen(): boolean {
    return view !== null && !view.backdrop.hidden;
  }

  function closeViewer(): void {
    if (!view || !isOpen()) return;
    view.backdrop.hidden = true;
    view.image.removeAttribute('src');
    document.documentElement.style.overflow = overflowBeforeOpen;
    if (focusBeforeOpen instanceof HTMLElement) focusBeforeOpen.focus();
    focusBeforeOpen = null;
  }

  /** Keeps Tab cycling among the viewer's buttons. */
  function keepFocusInside(event: KeyboardEvent): void {
    const shadow = view?.host.shadowRoot;
    if (!shadow) return;
    const focusable = [...shadow.querySelectorAll<HTMLButtonElement>('button:not([hidden])')];
    const index = focusable.indexOf(shadow.activeElement as HTMLButtonElement);
    const next = (index + (event.shiftKey ? -1 : 1) + focusable.length) % focusable.length;
    event.preventDefault();
    focusable[next]?.focus();
  }

  // Captured on window so the preview dialog behind does not also act on these keys.
  const onKeydown = (event: KeyboardEvent) => {
    if (!isOpen()) return;
    event.stopPropagation();
    if (event.key === 'Escape') closeViewer();
    else if (event.key === 'ArrowLeft') show(current - 1);
    else if (event.key === 'ArrowRight') show(current + 1);
    else if (event.key === 'Tab') keepFocusInside(event);
  };
  window.addEventListener('keydown', onKeydown, true);

  return {
    open(newSources, index, newOnShow) {
      const { backdrop, arrows, position, close } = ensureView();
      if (!isOpen()) {
        focusBeforeOpen = deepActiveElement();
        // The page behind would otherwise scroll under the picture.
        overflowBeforeOpen = document.documentElement.style.overflow;
        document.documentElement.style.overflow = 'hidden';
      }
      sources = newSources;
      onShow = newOnShow;
      const single = sources.length < 2;
      arrows.forEach((arrow) => (arrow.hidden = single));
      position.hidden = single;
      backdrop.hidden = false;
      show(index);
      close.focus();
    },
    isOpen,
    dispose() {
      closeViewer();
      window.removeEventListener('keydown', onKeydown, true);
      view?.host.remove();
      view = null;
    },
  };
}
