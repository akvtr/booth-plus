import type { Locator, Page } from '@playwright/test';
import { expect, test } from './test';

const ITEM_LIST_PAGE = 'https://booth.pm/ja/items';
// Wide enough for the preview panel beside the results.
const WIDE_WINDOW = { width: 1600, height: 900 };
// Below the preview panel's breakpoint, but with the sidebar.
const MEDIUM_WINDOW = { width: 1400, height: 900 };
const DEFAULT_SIDEBAR_WIDTH = 176;
const DEFAULT_PREVIEW_PANEL_WIDTH = 400;
const DRAG_DISTANCE = 100;
const DRAG_STEPS = 5;

const sidebar = (page: Page) => page.locator('#sidebar');
const previewPanel = (page: Page) => page.locator('booth-plus-preview-panel');
const handle = (page: Page, column: 'sidebar' | 'previewPanel') =>
  page.locator(`booth-plus-resize-handle[data-column="${column}"]`);

async function widthOf(locator: Locator): Promise<number> {
  return Math.round((await locator.boundingBox())!.width);
}

async function drag(page: Page, target: Locator, deltaX: number): Promise<void> {
  const box = (await target.boundingBox())!;
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + deltaX, y, { steps: DRAG_STEPS });
  await page.mouse.up();
}

test.beforeEach(async ({ page }) => {
  await page.setViewportSize(WIDE_WINDOW);
  await page.goto(ITEM_LIST_PAGE);
  await expect(previewPanel(page)).toBeVisible();
});

test('lays out the sidebar, the results and the preview panel side by side', async ({ page }) => {
  expect(await widthOf(sidebar(page))).toBe(DEFAULT_SIDEBAR_WIDTH);
  expect(await widthOf(previewPanel(page))).toBe(DEFAULT_PREVIEW_PANEL_WIDTH);

  // Each handle sits in the gap beside its column, between it and the results.
  const sidebarBox = (await sidebar(page).boundingBox())!;
  const panelBox = (await previewPanel(page).boundingBox())!;
  const sidebarHandleBox = (await handle(page, 'sidebar').boundingBox())!;
  const panelHandleBox = (await handle(page, 'previewPanel').boundingBox())!;
  expect(sidebarHandleBox.x).toBeCloseTo(sidebarBox.x + sidebarBox.width, 0);
  expect(panelHandleBox.x + panelHandleBox.width).toBeCloseTo(panelBox.x, 0);
});

test('resizes the sidebar and the preview panel by dragging, and keeps the widths after a reload', async ({ page }) => {
  await drag(page, handle(page, 'sidebar'), DRAG_DISTANCE);
  await drag(page, handle(page, 'previewPanel'), -DRAG_DISTANCE);
  expect(await widthOf(sidebar(page))).toBe(DEFAULT_SIDEBAR_WIDTH + DRAG_DISTANCE);
  expect(await widthOf(previewPanel(page))).toBe(DEFAULT_PREVIEW_PANEL_WIDTH + DRAG_DISTANCE);

  await page.reload();
  await expect(previewPanel(page)).toBeVisible();
  await expect.poll(() => widthOf(sidebar(page))).toBe(DEFAULT_SIDEBAR_WIDTH + DRAG_DISTANCE);
  await expect.poll(() => widthOf(previewPanel(page))).toBe(DEFAULT_PREVIEW_PANEL_WIDTH + DRAG_DISTANCE);
});

test('puts a column back to its default width on double click', async ({ page }) => {
  await drag(page, handle(page, 'sidebar'), DRAG_DISTANCE);
  await handle(page, 'sidebar').dblclick();
  expect(await widthOf(sidebar(page))).toBe(DEFAULT_SIDEBAR_WIDTH);
});

test('hides the preview panel and its handle in a narrower window, keeping the sidebar handle', async ({ page }) => {
  await page.setViewportSize(MEDIUM_WINDOW);
  await expect(previewPanel(page)).toBeHidden();
  await expect(handle(page, 'previewPanel')).toBeHidden();
  await expect(handle(page, 'sidebar')).toBeVisible();
});
