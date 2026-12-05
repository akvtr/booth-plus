import { expect, it } from 'vitest';
import { darkColorFor, darkenValue, mirrorColor, parseColor } from '@/src/features/darkMode/colors';

it('reads the color notations BOOTH uses', () => {
  expect(parseColor('#fff')).toEqual({ rgb: [255, 255, 255], alpha: '1' });
  expect(parseColor('#252F3D')).toEqual({ rgb: [37, 47, 61], alpha: '1' });
  expect(parseColor('#00000014')).toEqual({ rgb: [0, 0, 0], alpha: '0.078' });
  expect(parseColor('rgba(0, 0, 0, 0.16)')).toEqual({ rgb: [0, 0, 0], alpha: '0.16' });
  expect(parseColor('rgb(255 255 255 / var(--tw-bg-opacity))')).toEqual({
    rgb: [255, 255, 255],
    alpha: 'var(--tw-bg-opacity)',
  });
  expect(parseColor('white')).toEqual({ rgb: [255, 255, 255], alpha: '1' });
  expect(parseColor('currentColor')).toBeNull();
  expect(parseColor('rgb(var(--x))')).toBeNull();
});

it('mirrors lightness like charcoal\'s dark palette', () => {
  // charcoal maps white to #1f1f1f (lightness 0.12).
  expect(mirrorColor(parseColor('#fff')!)).toBe('rgb(31 31 31)');
  expect(mirrorColor(parseColor('#000')!)).toBe('rgb(230 230 230)');
  expect(mirrorColor(parseColor('rgb(255 255 255 / 0.5)')!)).toBe('rgb(31 31 31 / 0.5)');
});

it('keeps vivid accents such as BOOTH red', () => {
  expect(mirrorColor(parseColor('#fc4d50')!)).toBeNull();
});

it('keeps the dark badge teal as a background but lightens it as text, to stay readable', () => {
  const teal = parseColor('#1b7f8c')!;
  expect(darkColorFor('background', teal)).toBeNull();
  expect(darkColorFor('text', teal)).toBe('rgb(132 222 233)');
});

it('only darkens light backgrounds and borders, and only lightens dark text', () => {
  const white = parseColor('#fff')!;
  const navy = parseColor('#252f3d')!;
  expect(darkColorFor('background', white)).not.toBeNull();
  expect(darkColorFor('border', white)).not.toBeNull();
  // White text on a colored button stays white.
  expect(darkColorFor('text', white)).toBeNull();
  expect(darkColorFor('text', navy)).not.toBeNull();
  // A dark background (a tooltip, a dark button) is already dark.
  expect(darkColorFor('background', navy)).toBeNull();
});

it('rewrites colors inside a value and keeps everything else', () => {
  expect(darkenValue('1px solid #e5e5e5', 'border')).toBe('1px solid rgb(47 47 47)');
  expect(darkenValue('linear-gradient(#fff, rgba(255, 255, 255, 0))', 'background')).toBe(
    'linear-gradient(rgb(31 31 31), rgb(31 31 31 / 0))',
  );
  expect(darkenValue('rgb(255 255 255 / var(--tw-bg-opacity))', 'background')).toBe(
    'rgb(31 31 31 / var(--tw-bg-opacity))',
  );
  expect(darkenValue('var(--charcoal-text1)', 'text')).toBe('var(--charcoal-text1)');
});

it('turns a faintly tinted white into a near-neutral gray, not a clearly colored one', () => {
  // BOOTH's section background; its faint blue tint has an HSL saturation of 0.34.
  const dark = parseColor(mirrorColor(parseColor('#f1f5f8')!)!)!;
  const [red, green, blue] = dark.rgb;
  expect(Math.max(red, green, blue) - Math.min(red, green, blue)).toBeLessThanOrEqual(8);
});
