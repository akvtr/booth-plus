import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import {
  createPurchaseImageBlob,
  drawPurchaseImage,
  type PurchaseImageData,
} from '@/src/features/purchaseTotal/purchaseImage';

// Messages switch to English for good, so each test loads its own copy through this mock instead.
const language = vi.hoisted(() => ({ isEnglish: false }));
vi.mock('@/src/ui/messages', async (importOriginal) => {
  const japanese = (await importOriginal<typeof import('@/src/ui/messages')>()).MESSAGES;
  vi.resetModules();
  const copy = await importOriginal<typeof import('@/src/ui/messages')>();
  copy.useEnglishMessages();
  const english = copy.MESSAGES;
  return {
    get MESSAGES() {
      return language.isEnglish ? english : japanese;
    },
  };
});

const COLOURS = { surface: 'surface', text: 'text', subText: 'sub', bar: 'bar', mutedBar: 'muted', brand: 'brand' };
const CHARACTER_WIDTH = 9;
const AMOUNT_RIGHT = 768;
const TOTALED_AT = new Date(2026, 11, 5, 12, 34, 56);

interface DrawnText {
  text: string;
  x: number;
  y: number;
  font: string;
  colour: string;
  align: string;
}
interface DrawnRectangle {
  x: number;
  y: number;
  width: number;
  height: number;
  colour: string;
}

let texts: DrawnText[];
let rectangles: DrawnRectangle[];
let numbers: number[];
let canvas: HTMLCanvasElement;

// happy-dom draws nothing, so this records the calls and gives every character the same width.
function recordingContext(): CanvasRenderingContext2D {
  const recordNumbers = (...values: number[]) => void numbers.push(...values);
  const context = {
    font: '',
    fillStyle: '',
    textAlign: '',
    textBaseline: '',
    scale: recordNumbers,
    translate: recordNumbers,
    save: () => {},
    restore: () => {},
    fill: () => {},
    measureText: (text: string) => ({ width: text.length * CHARACTER_WIDTH }),
    fillText(text: string, x: number, y: number) {
      recordNumbers(x, y);
      texts.push({ text, x, y, font: context.font, colour: context.fillStyle, align: context.textAlign });
    },
    fillRect(x: number, y: number, width: number, height: number) {
      recordNumbers(x, y, width, height);
      rectangles.push({ x, y, width, height, colour: context.fillStyle });
    },
  };
  return context as unknown as CanvasRenderingContext2D;
}

function imageData(overrides: Partial<PurchaseImageData> = {}): PurchaseImageData {
  return {
    total: 4000,
    orderCount: 4,
    totaledAt: TOTALED_AT,
    years: [
      { year: 2024, total: 1000 },
      { year: 2025, total: 0 },
      { year: 2026, total: 3000 },
    ],
    selectedYear: 2026,
    months: [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 2999],
    ...overrides,
  };
}

const bars = () => rectangles.slice(1);
const drawnTexts = () => texts.map(({ text }) => text);
const amounts = () => texts.filter(({ align }) => align === 'right');

beforeEach(() => {
  language.isEnglish = false;
  texts = [];
  rectangles = [];
  numbers = [];
  canvas = document.createElement('canvas');
  vi.stubGlobal('Path2D', class {});
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation((() => recordingContext()) as never);
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

it('draws the total, every year and every month with its amount', () => {
  drawPurchaseImage(canvas, imageData(), COLOURS);
  expect([canvas.width, canvas.height]).toEqual([1600, (256 + 32 * 15) * 2]);
  expect(rectangles[0]).toEqual({ x: 0, y: 0, width: 800, height: 256 + 32 * 15, colour: 'surface' });
  expect(drawnTexts()).toEqual([
    '購入金額の合計',
    '¥ 4,000',
    `4 件 / 最終集計: ${TOTALED_AT.toLocaleString('ja-JP')}`,
    '年別',
    ...['2024年', '¥ 1,000', '2025年', '¥ 0', '2026年', '¥ 3,000'],
    '2026年の月別(¥ 3,000)',
    ...imageData().months.flatMap((total, index) => [`${index + 1}月`, `¥ ${total.toLocaleString('ja-JP')}`]),
  ]);
  expect(amounts()).toHaveLength(15);
  expect(amounts().every(({ x, colour }) => x === AMOUNT_RIGHT && colour === 'text')).toBe(true);
});

it('marks the selected year, keeps tiny amounts visible and draws no bar for zero', () => {
  drawPurchaseImage(canvas, imageData(), COLOURS);
  const [year2024, year2026, january, december] = bars();
  expect(bars()).toHaveLength(4);
  expect([year2024, year2026, january, december].map((bar) => bar!.colour)).toEqual(['muted', 'bar', 'bar', 'bar']);
  expect(year2024!.width).toBeCloseTo(year2026!.width / 3);
  expect(january!.width).toBe(2);
  expect(december!.width).toBe(year2026!.width);
  const yearLabels = texts.filter(({ text }) => /^\d+年$/.test(text));
  expect(yearLabels.map(({ font }) => font.split(' ')[0])).toEqual(['400', '400', '600']);
});

it('draws only the amounts when every purchase was free', () => {
  const months = new Array<number>(12).fill(0);
  drawPurchaseImage(canvas, imageData({ total: 0, years: [{ year: 2026, total: 0 }], months }), COLOURS);
  expect(bars()).toEqual([]);
  expect(amounts().map(({ text }) => text)).toEqual(new Array(13).fill('¥ 0'));
});

it('fits many years and very long English amounts without overlap', () => {
  language.isEnglish = true;
  const total = 1_234_567_890_123;
  const years = Array.from({ length: 14 }, (_, index) => ({ year: 2013 + index, total }));
  drawPurchaseImage(canvas, imageData({ total, orderCount: 1, years }), COLOURS);

  expect(canvas.height).toBe((256 + 32 * 26) * 2);
  expect(drawnTexts()).toContain(`1 order / Last updated: ${TOTALED_AT.toLocaleString('en-US')}`);
  expect(drawnTexts()).toEqual(expect.arrayContaining(['Total spent', 'By year', '2013', '2026', 'Jan', 'Dec']));
  const longAmount = '1,234,567,890,123 JPY';
  expect(amounts().filter(({ text }) => text === longAmount)).toHaveLength(14);
  const amountLeft = AMOUNT_RIGHT - longAmount.length * CHARACTER_WIDTH;
  expect(bars().every(({ x, width }) => width >= 2 && x + width <= amountLeft)).toBe(true);
  const lastText = Math.max(...texts.map(({ y }) => y));
  expect(lastText).toBeLessThan(canvas.height / 2);
  expect(numbers.every(Number.isFinite)).toBe(true);
});

it('fails rather than cutting an amount that leaves no room for the bars', () => {
  vi.mocked(HTMLCanvasElement.prototype.getContext).mockImplementation((() => {
    const context = recordingContext();
    context.measureText = () => ({ width: 700 }) as TextMetrics;
    return context;
  }) as never);
  expect(() => drawPurchaseImage(canvas, imageData(), COLOURS)).toThrow();
});

it('encodes a PNG, and rejects when the canvas cannot be drawn or encoded', async () => {
  const image = new Blob(['png']);
  const toBlob = vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation((callback) => callback(image));
  expect(await createPurchaseImageBlob(imageData(), COLOURS)).toBe(image);
  expect(toBlob.mock.calls[0]![1]).toBe('image/png');

  toBlob.mockImplementation((callback) => callback(null));
  await expect(createPurchaseImageBlob(imageData(), COLOURS)).rejects.toThrow();
  toBlob.mockImplementation(() => {
    throw new Error('Too large');
  });
  await expect(createPurchaseImageBlob(imageData(), COLOURS)).rejects.toThrow('Too large');
  vi.mocked(HTMLCanvasElement.prototype.getContext).mockReturnValue(null);
  await expect(createPurchaseImageBlob(imageData(), COLOURS)).rejects.toThrow();
});
