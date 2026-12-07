import { afterEach, expect, it, vi } from 'vitest';
import {
  clampWidth,
  COLUMN_WIDTH_RANGES,
  mountResizeHandles,
  type ResizableColumn,
} from '@/src/features/wideLayout/resizeHandles';
import type { WideLayoutWidths } from '@/src/storage/items';

const RESULTS_MIN_WIDTH = 600;
const DEFAULT_WIDTHS: WideLayoutWidths = { sidebar: 176, previewPanel: 400 };

let unmount: () => void = () => {};

afterEach(() => {
  unmount();
  document.body.innerHTML = '';
});

function setUp(resultsWidth = 2000) {
  const widths = { ...DEFAULT_WIDTHS };
  const layout = document.createElement('div');
  document.body.append(layout);
  const results = document.createElement('div');
  results.getBoundingClientRect = () => ({ width: resultsWidth }) as DOMRect;
  const options = {
    widthOf: (column: ResizableColumn) => widths[column],
    resize: vi.fn((column: ResizableColumn, width: number) => (widths[column] = width)),
    commit: vi.fn(),
    reset: vi.fn((column: ResizableColumn) => (widths[column] = DEFAULT_WIDTHS[column])),
    results: () => results,
    resultsMinWidth: RESULTS_MIN_WIDTH,
  };
  unmount = mountResizeHandles(layout, options);
  const handle = (column: ResizableColumn) =>
    layout.querySelector<HTMLElement>(`booth-plus-resize-handle[data-column="${column}"]`)!;
  return { widths, options, layout, handle };
}

function drag(handle: HTMLElement, fromX: number, toX: number): void {
  handle.dispatchEvent(new PointerEvent('pointerdown', { button: 0, clientX: fromX, pointerId: 1, cancelable: true }));
  handle.dispatchEvent(new PointerEvent('pointermove', { clientX: toX, pointerId: 1 }));
  handle.dispatchEvent(new PointerEvent('pointerup', { clientX: toX, pointerId: 1 }));
}

const pressKey = (handle: HTMLElement, key: string) =>
  handle.dispatchEvent(new KeyboardEvent('keydown', { key, cancelable: true }));

it('clamps widths into each column\'s range and rounds them', () => {
  expect(clampWidth('sidebar', 0)).toBe(COLUMN_WIDTH_RANGES.sidebar.min);
  expect(clampWidth('sidebar', 10_000)).toBe(COLUMN_WIDTH_RANGES.sidebar.max);
  expect(clampWidth('previewPanel', 400.6)).toBe(401);
  // A tighter limit from the room left for the results applies on top of the range.
  expect(clampWidth('previewPanel', 900, 500)).toBe(500);
});

it('puts a labelled separator beside each column until unmounted', () => {
  const { layout, handle } = setUp();
  expect(handle('sidebar').getAttribute('role')).toBe('separator');
  expect(handle('sidebar').getAttribute('aria-label')).toBe('フィルタの幅');
  expect(handle('previewPanel').getAttribute('aria-label')).toBe('プレビューの幅');
  expect(handle('sidebar').getAttribute('aria-valuenow')).toBe('176');
  expect(handle('previewPanel').getAttribute('aria-valuemax')).toBe(String(COLUMN_WIDTH_RANGES.previewPanel.max));

  unmount();
  expect(layout.children).toHaveLength(0);
});

it('grows the sidebar when dragged right and the preview panel when dragged left, then keeps the widths', () => {
  const { widths, options, handle } = setUp();

  drag(handle('sidebar'), 100, 150);
  expect(widths.sidebar).toBe(226);
  expect(handle('sidebar').getAttribute('aria-valuenow')).toBe('226');

  drag(handle('previewPanel'), 1000, 900);
  expect(widths.previewPanel).toBe(500);
  expect(options.commit).toHaveBeenCalledTimes(2);
});

it('stops a drag at the column\'s range', () => {
  const { widths, handle } = setUp();
  drag(handle('sidebar'), 100, -500);
  expect(widths.sidebar).toBe(COLUMN_WIDTH_RANGES.sidebar.min);
  drag(handle('previewPanel'), 1000, -1000);
  expect(widths.previewPanel).toBe(COLUMN_WIDTH_RANGES.previewPanel.max);
});

it('leaves the results column at least its minimum width', () => {
  // 400 + 700 - 600 leaves room for a 500px panel.
  const { widths, handle } = setUp(700);
  drag(handle('previewPanel'), 1000, 500);
  expect(widths.previewPanel).toBe(500);
});

it('ignores drags with a button other than the main one', () => {
  const { widths, options, handle } = setUp();
  handle('sidebar').dispatchEvent(new PointerEvent('pointerdown', { button: 2, clientX: 100, pointerId: 1 }));
  handle('sidebar').dispatchEvent(new PointerEvent('pointermove', { clientX: 300, pointerId: 1 }));
  handle('sidebar').dispatchEvent(new PointerEvent('pointerup', { clientX: 300, pointerId: 1 }));
  expect(widths.sidebar).toBe(DEFAULT_WIDTHS.sidebar);
  expect(options.commit).not.toHaveBeenCalled();
});

it('stops following the pointer once the drag ends', () => {
  const { widths, handle } = setUp();
  drag(handle('sidebar'), 100, 150);
  handle('sidebar').dispatchEvent(new PointerEvent('pointermove', { clientX: 300, pointerId: 1 }));
  expect(widths.sidebar).toBe(226);
  expect(handle('sidebar').dataset.dragging).toBeUndefined();
});

it('steps the width with the arrow keys in the same direction as a drag', () => {
  const { widths, options, handle } = setUp();
  pressKey(handle('sidebar'), 'ArrowRight');
  expect(widths.sidebar).toBe(192);
  pressKey(handle('previewPanel'), 'ArrowRight');
  expect(widths.previewPanel).toBe(384);
  expect(options.commit).toHaveBeenCalledTimes(2);

  pressKey(handle('sidebar'), 'Enter');
  expect(options.commit).toHaveBeenCalledTimes(2);
});

it('resets a column on double click', () => {
  const { widths, options, handle } = setUp();
  drag(handle('sidebar'), 100, 200);
  handle('sidebar').dispatchEvent(new MouseEvent('dblclick'));
  expect(options.reset).toHaveBeenCalledWith('sidebar');
  expect(widths.sidebar).toBe(DEFAULT_WIDTHS.sidebar);
  expect(handle('sidebar').getAttribute('aria-valuenow')).toBe(String(DEFAULT_WIDTHS.sidebar));
});
