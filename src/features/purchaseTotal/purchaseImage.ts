import {
  BRAND_MARK_LETTERS_PATH,
  BRAND_MARK_TILE_PATH,
  LOGO_BOOTH_PATH,
  LOGO_PLUS_PATH,
  LOGO_VIEW_BOX,
} from '@/src/ui/brandMarkPaths';
import { MESSAGES } from '@/src/ui/messages';
import type { YearTotal } from './purchaseSummary';

/** Everything the image shows. Orders and the chosen month stay out, so sharing the image never reveals what was bought. */
export interface PurchaseImageData {
  total: number;
  orderCount: number;
  totaledAt: Date;
  years: readonly YearTotal[];
  selectedYear: number;
  // Twelve totals of the selected year, January first.
  months: readonly number[];
}

export interface PurchaseImageColours {
  surface: string;
  text: string;
  subText: string;
  bar: string;
  mutedBar: string;
  brand: string;
}

interface ChartRow {
  label: string;
  value: number;
  isEmphasised: boolean;
  barColour: string;
}

interface TextStyle {
  size: number;
  lineHeight: number;
  weight: number;
}

const IMAGE_TYPE = 'image/png';
// Fixed rather than the screen's own ratio, so the file is equally sharp and equally large on every device.
const PIXEL_RATIO = 2;

const IMAGE_WIDTH = 800;
const MARGIN = 32;
const CONTENT_RIGHT = IMAGE_WIDTH - MARGIN;
const CONTENT_WIDTH = CONTENT_RIGHT - MARGIN;
const BOTTOM_MARGIN = 20;

const LABEL_TOP = 32;
const TOTAL_TOP = 60;
const DETAILS_TOP = 104;
const YEARLY_HEADING_TOP = 152;
const HEADING_GAP = 8;
const CHART_GAP = 20;

const ROW_HEIGHT = 32;
const BAR_HEIGHT = 16;
const MIN_BAR_WIDTH = 2;
const COLUMN_GAP = 16;
const COLUMN_WIDTH_STEP = 4;
const MIN_LABEL_WIDTH = 80;
const MIN_AMOUNT_WIDTH = 144;

const LOGO_HEIGHT = 24;
const MARK_LETTERS_COLOUR = '#fff';

const FONT_FAMILY = 'system-ui, sans-serif';
const REGULAR_WEIGHT = 400;
const STRONG_WEIGHT = 600;
const BODY_TEXT: TextStyle = { size: 16, lineHeight: 24, weight: REGULAR_WEIGHT };
const TOTAL_TEXT: TextStyle = { size: 32, lineHeight: 40, weight: STRONG_WEIGHT };
const HEADING_TEXT: TextStyle = { size: 20, lineHeight: 24, weight: STRONG_WEIGHT };

const rowTextStyle = (row: ChartRow): TextStyle => ({
  size: BODY_TEXT.size,
  lineHeight: ROW_HEIGHT,
  weight: row.isEmphasised ? STRONG_WEIGHT : REGULAR_WEIGHT,
});

function setFont(context: CanvasRenderingContext2D, { weight, size }: TextStyle): void {
  context.font = `${weight} ${size}px ${FONT_FAMILY}`;
}

/** Draws one line of text centred in its line height, squeezed only when it is wider than the content. */
function drawText(
  context: CanvasRenderingContext2D,
  text: string,
  x: number,
  top: number,
  style: TextStyle,
  colour: string,
  align: 'left' | 'right' = 'left',
): void {
  setFont(context, style);
  context.fillStyle = colour;
  context.textAlign = align;
  context.textBaseline = 'middle';
  context.fillText(text, x, top + style.lineHeight / 2, CONTENT_WIDTH);
}

function drawSignature(context: CanvasRenderingContext2D, colours: PurchaseImageColours): void {
  const [, , logoWidth, logoHeight] = LOGO_VIEW_BOX.split(' ').map(Number);
  const scale = LOGO_HEIGHT / logoHeight!;
  context.save();
  context.translate(CONTENT_RIGHT - logoWidth! * scale, LABEL_TOP);
  context.scale(scale, scale);
  context.fillStyle = colours.brand;
  context.fill(new Path2D(BRAND_MARK_TILE_PATH));
  context.fillStyle = MARK_LETTERS_COLOUR;
  context.fill(new Path2D(BRAND_MARK_LETTERS_PATH), 'evenodd');
  context.fillStyle = colours.text;
  context.fill(new Path2D(LOGO_BOOTH_PATH));
  context.fillStyle = colours.brand;
  context.fill(new Path2D(LOGO_PLUS_PATH));
  context.restore();
}

function columnWidth(
  context: CanvasRenderingContext2D,
  rows: readonly ChartRow[],
  textOf: (row: ChartRow) => string,
  minWidth: number,
): number {
  const widths = rows.map((row) => {
    setFont(context, rowTextStyle(row));
    return context.measureText(textOf(row)).width;
  });
  return Math.max(minWidth, Math.ceil(Math.max(...widths) / COLUMN_WIDTH_STEP) * COLUMN_WIDTH_STEP);
}

const amountText = (row: ChartRow) => MESSAGES.orderAmount(row.value);

function drawChart(
  context: CanvasRenderingContext2D,
  rows: readonly ChartRow[],
  top: number,
  barLeft: number,
  maxBarWidth: number,
  colours: PurchaseImageColours,
): void {
  const maxValue = Math.max(...rows.map((row) => row.value));
  rows.forEach((row, index) => {
    const rowTop = top + index * ROW_HEIGHT;
    const style = rowTextStyle(row);
    drawText(context, row.label, MARGIN, rowTop, style, row.isEmphasised ? colours.text : colours.subText);
    drawText(context, amountText(row), CONTENT_RIGHT, rowTop, style, colours.text, 'right');
    if (row.value <= 0) return;
    context.fillStyle = row.barColour;
    context.fillRect(
      barLeft,
      rowTop + (ROW_HEIGHT - BAR_HEIGHT) / 2,
      Math.max(MIN_BAR_WIDTH, (row.value / maxValue) * maxBarWidth),
      BAR_HEIGHT,
    );
  });
}

/** Draws the totals and both charts, resizing the canvas to fit. Throws rather than leaving anything out. */
export function drawPurchaseImage(
  canvas: HTMLCanvasElement,
  data: PurchaseImageData,
  colours: PurchaseImageColours,
): void {
  const yearRows = data.years.map(({ year, total }): ChartRow => {
    const isSelected = year === data.selectedYear;
    return {
      label: MESSAGES.yearLabel(year),
      value: total,
      isEmphasised: isSelected,
      barColour: isSelected ? colours.bar : colours.mutedBar,
    };
  });
  const monthRows = data.months.map((total, monthIndex): ChartRow => ({
    label: MESSAGES.monthLabel(monthIndex),
    value: total,
    isEmphasised: false,
    barColour: colours.bar,
  }));
  const yearlyChartTop = YEARLY_HEADING_TOP + HEADING_TEXT.lineHeight + HEADING_GAP;
  const monthlyHeadingTop = yearlyChartTop + yearRows.length * ROW_HEIGHT + CHART_GAP;
  const monthlyChartTop = monthlyHeadingTop + HEADING_TEXT.lineHeight + HEADING_GAP;
  const imageHeight = monthlyChartTop + monthRows.length * ROW_HEIGHT + BOTTOM_MARGIN;

  canvas.width = IMAGE_WIDTH * PIXEL_RATIO;
  canvas.height = imageHeight * PIXEL_RATIO;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('No 2D canvas context');
  context.scale(PIXEL_RATIO, PIXEL_RATIO);

  // Shared by both charts, so their bars start on the same line.
  const rows = [...yearRows, ...monthRows];
  const labelWidth = columnWidth(context, rows, (row) => row.label, MIN_LABEL_WIDTH);
  const amountWidth = columnWidth(context, rows, amountText, MIN_AMOUNT_WIDTH);
  const barLeft = MARGIN + labelWidth + COLUMN_GAP;
  const maxBarWidth = CONTENT_RIGHT - amountWidth - COLUMN_GAP - barLeft;
  if (!(maxBarWidth >= MIN_BAR_WIDTH)) throw new Error('No room for the bars beside the amounts');

  context.fillStyle = colours.surface;
  context.fillRect(0, 0, IMAGE_WIDTH, imageHeight);
  drawText(context, MESSAGES.purchaseTotalLabel, MARGIN, LABEL_TOP, BODY_TEXT, colours.subText);
  drawText(context, MESSAGES.orderAmount(data.total), MARGIN, TOTAL_TOP, TOTAL_TEXT, colours.text);
  const details = MESSAGES.purchaseTotalDetails(data.orderCount, data.totaledAt);
  drawText(context, details, MARGIN, DETAILS_TOP, BODY_TEXT, colours.subText);
  drawSignature(context, colours);

  drawText(context, MESSAGES.yearlyChartHeading, MARGIN, YEARLY_HEADING_TOP, HEADING_TEXT, colours.text);
  drawChart(context, yearRows, yearlyChartTop, barLeft, maxBarWidth, colours);
  const selectedYearTotal = data.months.reduce((sum, total) => sum + total, 0);
  const monthlyHeading = MESSAGES.monthlyChartHeading(data.selectedYear, selectedYearTotal);
  drawText(context, monthlyHeading, MARGIN, monthlyHeadingTop, HEADING_TEXT, colours.text);
  drawChart(context, monthRows, monthlyChartTop, barLeft, maxBarWidth, colours);
}

/** Draws the image before returning, then encodes it. Rejects when either step fails. */
export async function createPurchaseImageBlob(data: PurchaseImageData, colours: PurchaseImageColours): Promise<Blob> {
  const canvas = document.createElement('canvas');
  drawPurchaseImage(canvas, data, colours);
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, IMAGE_TYPE));
  if (!blob) throw new Error('The canvas could not be encoded');
  return blob;
}
