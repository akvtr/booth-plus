import { BRAND_MARK_LETTERS_PATH, BRAND_MARK_TILE_PATH, BRAND_MARK_VIEW_BOX } from './brandMarkPaths';
import { svgIcon } from './dom';

const TILE_FILL = 'var(--bp-color-brand)';
const LETTERS_FILL = '#fff';

/**
 * The B+ mark as an SVG drawn from the same outlines as the extension icon, so every mark on the page
 * matches the icon and stays centered whatever fonts the page has. It sizes to its container.
 */
export function createBrandMark(): SVGSVGElement {
  const mark = svgIcon(BRAND_MARK_VIEW_BOX, [BRAND_MARK_TILE_PATH, BRAND_MARK_LETTERS_PATH]);
  const [tile, letters] = mark.querySelectorAll('path');
  tile!.style.fill = TILE_FILL;
  letters!.style.fill = LETTERS_FILL;
  letters!.setAttribute('fill-rule', 'evenodd');
  mark.style.display = 'block';
  mark.style.width = '100%';
  mark.style.height = '100%';
  return mark;
}
