import type { WideLayoutWidths } from '@/src/storage/items';
import { MESSAGES } from '@/src/ui/messages';

export const RESIZE_HANDLE_TAG = 'booth-plus-resize-handle';

export type ResizableColumn = keyof WideLayoutWidths;

// Wide enough for the filters' labels at the low end; past the high end the results lose too much.
export const COLUMN_WIDTH_RANGES: Record<ResizableColumn, { min: number; max: number }> = {
  sidebar: { min: 160, max: 480 },
  previewPanel: { min: 320, max: 960 },
};
const KEYBOARD_STEP = 16;

// A function, not a table, so the label is read after the page language is chosen.
const labelOf = (column: ResizableColumn): string =>
  column === 'sidebar' ? MESSAGES.resizeSidebar : MESSAGES.resizePreviewPanel;

export function clampWidth(column: ResizableColumn, width: number, max = COLUMN_WIDTH_RANGES[column].max): number {
  return Math.round(Math.min(Math.max(width, COLUMN_WIDTH_RANGES[column].min), max));
}

export interface ResizeHandleOptions {
  widthOf(column: ResizableColumn): number;
  // Called on every move of a drag; the width is already in range.
  resize(column: ResizableColumn, width: number): void;
  // Called once a drag or key press ends, to keep the widths.
  commit(): void;
  reset(column: ResizableColumn): void;
  // The results column, whose width bounds how far the others may grow.
  results(): HTMLElement | null;
  // How narrow a drag may leave the results column.
  resultsMinWidth: number;
}

function createHandle(column: ResizableColumn, options: ResizeHandleOptions): HTMLElement {
  const handle = document.createElement(RESIZE_HANDLE_TAG);
  handle.dataset.column = column;
  handle.tabIndex = 0;
  handle.title = MESSAGES.resizeHint;
  handle.setAttribute('role', 'separator');
  handle.setAttribute('aria-orientation', 'vertical');
  handle.setAttribute('aria-label', labelOf(column));
  handle.setAttribute('aria-valuemin', String(COLUMN_WIDTH_RANGES[column].min));
  handle.setAttribute('aria-valuemax', String(COLUMN_WIDTH_RANGES[column].max));
  // The sidebar's handle is on its right and the panel's on its left, so dragging right grows only the sidebar.
  const direction = column === 'sidebar' ? 1 : -1;

  const maxWidth = () => {
    const resultsWidth = options.results()?.getBoundingClientRect().width ?? 0;
    const room = options.widthOf(column) + resultsWidth - options.resultsMinWidth;
    return Math.max(COLUMN_WIDTH_RANGES[column].min, Math.min(COLUMN_WIDTH_RANGES[column].max, room));
  };
  const resize = (width: number) => {
    options.resize(column, width);
    handle.setAttribute('aria-valuenow', String(width));
  };
  handle.setAttribute('aria-valuenow', String(options.widthOf(column)));

  handle.addEventListener('pointerdown', (event) => {
    if (event.button !== 0) return;
    // Keeps the drag from selecting text on the page.
    event.preventDefault();
    handle.setPointerCapture(event.pointerId);
    handle.dataset.dragging = '';
    const startX = event.clientX;
    const startWidth = options.widthOf(column);
    const max = maxWidth();
    const onMove = (moveEvent: PointerEvent) => {
      resize(clampWidth(column, startWidth + direction * (moveEvent.clientX - startX), max));
    };
    const onEnd = () => {
      handle.removeEventListener('pointermove', onMove);
      handle.removeEventListener('pointerup', onEnd);
      handle.removeEventListener('pointercancel', onEnd);
      delete handle.dataset.dragging;
      options.commit();
    };
    handle.addEventListener('pointermove', onMove);
    handle.addEventListener('pointerup', onEnd);
    handle.addEventListener('pointercancel', onEnd);
  });

  handle.addEventListener('keydown', (event) => {
    const offset = { ArrowLeft: -KEYBOARD_STEP, ArrowRight: KEYBOARD_STEP }[event.key];
    if (offset === undefined) return;
    event.preventDefault();
    resize(clampWidth(column, options.widthOf(column) + direction * offset, maxWidth()));
    options.commit();
  });

  handle.addEventListener('dblclick', () => {
    options.reset(column);
    handle.setAttribute('aria-valuenow', String(options.widthOf(column)));
  });
  return handle;
}

/** Puts a drag handle in the gap beside the sidebar and beside the preview panel. Returns a function that removes them. */
export function mountResizeHandles(layout: HTMLElement, options: ResizeHandleOptions): () => void {
  const handles = (['sidebar', 'previewPanel'] as const).map((column) => createHandle(column, options));
  layout.append(...handles);
  return () => handles.forEach((handle) => handle.remove());
}
