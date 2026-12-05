/**
 * Color math for the dark theme: BOOTH's colors are turned dark by mirroring their lightness,
 * keeping hue so brand colors and badges stay recognizable.
 */

// How a color is used decides which colors change: only light backgrounds and borders get dark,
// and only dark text gets light. White text on a colored button, for example, stays white.
export type ColorRole = 'background' | 'text' | 'border';

export interface ParsedColor {
  rgb: [number, number, number];
  // Kept as written, so Tailwind's `var(--tw-bg-opacity)` survives the conversion.
  alpha: string;
}

const OPAQUE = '1';
const MAX_CHANNEL = 255;
const PERCENT_TO_CHANNEL = MAX_CHANNEL / 100;
const HUE_SECTOR_DEGREES = 60;
const HALF_LIGHTNESS = 0.5;

// Mirrored lightness follows charcoal's own dark palette, which maps white to #1f1f1f and its
// darkest text to about 90% lightness: dark = MIRROR_OFFSET - MIRROR_SLOPE * light, clamped.
const MIRROR_OFFSET = 1.02;
const MIRROR_SLOPE = 0.93;
const MIN_DARK_LIGHTNESS = 0.12;
const MAX_DARK_LIGHTNESS = 0.9;
// Mirrored colors are slightly muted, as dark themes usually are, to avoid glaring tints.
const MIRRORED_CHROMA_SCALE = 0.9;

// Vivid mid-tone colors (BOOTH red, badge teal) are accents that read on light and dark alike.
const ACCENT_MIN_SATURATION = 0.5;
const ACCENT_MIN_LIGHTNESS = 0.35;
const ACCENT_MAX_LIGHTNESS = 0.7;

const NAMED_COLORS: Record<string, [number, number, number]> = {
  white: [255, 255, 255],
  black: [0, 0, 0],
};

const HEX_PATTERN = /^#([0-9a-f]{3,8})$/;
const FUNCTION_PATTERN = /^rgba?\((.*)\)$/;
const SHORT_HEX_LENGTHS = new Set([3, 4]);
const HEX_WITH_ALPHA_LENGTH = 8;
const ALPHA_DIGITS = 3;

// One color token in a declaration value. The rgb() alternative allows one level of nested
// parentheses for Tailwind's `rgb(255 255 255 / var(--tw-bg-opacity))`.
export const COLOR_TOKEN_PATTERN = /#[0-9a-f]{3,8}\b|rgba?\((?:[^()]|\([^()]*\))*\)|\bwhite\b|\bblack\b/gi;

function parseHex(digits: string): ParsedColor | null {
  if (![3, 4, 6, 8].includes(digits.length)) return null;
  const full = SHORT_HEX_LENGTHS.has(digits.length) ? [...digits].map((digit) => digit + digit).join('') : digits;
  const channel = (index: number) => parseInt(full.slice(index * 2, index * 2 + 2), 16);
  const alpha =
    full.length === HEX_WITH_ALPHA_LENGTH ? String(Number((channel(3) / MAX_CHANNEL).toFixed(ALPHA_DIGITS))) : OPAQUE;
  return { rgb: [channel(0), channel(1), channel(2)], alpha };
}

function parseFunction(inside: string): ParsedColor | null {
  // Both `rgba(1, 2, 3, 0.5)` and `rgb(1 2 3 / 0.5)` occur.
  const [channelText = '', slashAlpha] = inside.split('/');
  const parts = channelText.split(/[\s,]+/).filter(Boolean);
  const channels = parts.slice(0, 3);
  if (channels.length < 3 || channels.some((part) => Number.isNaN(parseFloat(part)))) return null;
  const toChannel = (part: string) => (part.endsWith('%') ? parseFloat(part) * PERCENT_TO_CHANNEL : parseFloat(part));
  const [red, green, blue] = channels.map(toChannel) as [number, number, number];
  return { rgb: [red, green, blue], alpha: (slashAlpha ?? parts[3] ?? OPAQUE).trim() };
}

export function parseColor(text: string): ParsedColor | null {
  const normalized = text.trim().toLowerCase();
  const named = NAMED_COLORS[normalized];
  if (named) return { rgb: [...named], alpha: OPAQUE };
  const hex = HEX_PATTERN.exec(normalized);
  if (hex) return parseHex(hex[1]!);
  const call = FUNCTION_PATTERN.exec(normalized);
  return call ? parseFunction(call[1]!) : null;
}

type Hsl = [hue: number, saturation: number, lightness: number];

function toHsl([red, green, blue]: [number, number, number]): Hsl {
  const [r, g, b] = [red, green, blue].map((channel) => channel / MAX_CHANNEL) as [number, number, number];
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const lightness = (max + min) / 2;
  if (max === min) return [0, 0, lightness];
  const delta = max - min;
  const saturation = lightness > HALF_LIGHTNESS ? delta / (2 - max - min) : delta / (max + min);
  const sector = max === r ? (g - b) / delta + (g < b ? 6 : 0) : max === g ? (b - r) / delta + 2 : (r - g) / delta + 4;
  return [sector * HUE_SECTOR_DEGREES, saturation, lightness];
}

function fromHsl([hue, saturation, lightness]: Hsl): [number, number, number] {
  // The standard HSL to RGB conversion (CSS Color 4).
  const chroma = saturation * Math.min(lightness, 1 - lightness);
  const channel = (offset: number) => {
    const k = (offset + hue / 30) % 12;
    return lightness - chroma * Math.max(-1, Math.min(k - 3, 9 - k, 1));
  };
  return [channel(0), channel(8), channel(4)].map((value) => Math.round(value * MAX_CHANNEL)) as [
    number,
    number,
    number,
  ];
}

function formatColor(rgb: [number, number, number], alpha: string): string {
  return alpha === OPAQUE ? `rgb(${rgb.join(' ')})` : `rgb(${rgb.join(' ')} / ${alpha})`;
}

export function lightnessOf(color: ParsedColor): number {
  return toHsl(color.rgb)[2];
}

/** The color's dark-theme counterpart regardless of use, or null when it stays as it is. */
export function mirrorColor(color: ParsedColor): string | null {
  const [hue, saturation, lightness] = toHsl(color.rgb);
  const isAccent =
    saturation >= ACCENT_MIN_SATURATION && lightness >= ACCENT_MIN_LIGHTNESS && lightness <= ACCENT_MAX_LIGHTNESS;
  if (isAccent) return null;
  const mirrored = Math.min(MAX_DARK_LIGHTNESS, Math.max(MIN_DARK_LIGHTNESS, MIRROR_OFFSET - MIRROR_SLOPE * lightness));
  // Keep the amount of color (chroma), not HSL saturation: near white, a faint tint already has
  // a high saturation (BOOTH's #f1f5f8 is 0.34), which turned its dark counterpart clearly blue.
  const chroma = saturation * (1 - Math.abs(2 * lightness - 1)) * MIRRORED_CHROMA_SCALE;
  const room = 1 - Math.abs(2 * mirrored - 1);
  return formatColor(fromHsl([hue, Math.min(1, chroma / room), mirrored]), color.alpha);
}

/** The dark-theme color for a color used in `role`, or null when it stays as it is. */
export function darkColorFor(role: ColorRole, color: ParsedColor): string | null {
  const isLight = lightnessOf(color) > HALF_LIGHTNESS;
  const changes = role === 'text' ? !isLight : isLight;
  return changes ? mirrorColor(color) : null;
}

/** Rewrites every color token in a declaration value for its role; other text is kept. */
export function darkenValue(value: string, role: ColorRole): string {
  return value.replace(COLOR_TOKEN_PATTERN, (token) => {
    const color = parseColor(token);
    return (color && darkColorFor(role, color)) ?? token;
  });
}
