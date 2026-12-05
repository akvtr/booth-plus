import { expect, it } from 'vitest';
import {
  darkDeclarations,
  declarationsOf,
  generateDarkCssFromText,
  roleOfProperty,
  type Palette,
} from '@/src/features/darkMode/darkStylesheet';

// Mirrors charcoal on BOOTH (2026-12-05): generic families have dark steps, BOOTH's own do not.
const palette: Palette = {
  hasDark: (suffix) => suffix.startsWith('neutral-'),
  light: (suffix) => ({ 'booth-neutral-0': '#fff', 'booth-red-50': '#fc4d50' })[suffix] ?? '',
};

const generate = (css: string) => generateDarkCssFromText(css, palette);

it('overrides only the colors, with the original selector and importance', () => {
  const css = generate('.card { background-color: #fff; color: #252f3d; padding: 8px } .x { margin: 0 }');
  expect(css).toBe('.card { background-color: rgb(31 31 31); color: rgb(204 213 225) }');

  expect(generate('.a { color: #252f3d !important }')).toBe('.a { color: rgb(204 213 225) !important }');
});

it('keeps media conditions around the overrides', () => {
  expect(generate('@media (min-width: 600px) { .wide { background-color: #fff } }')).toBe(
    '@media (min-width: 600px) { .wide { background-color: rgb(31 31 31) } }',
  );
});

it('points charcoal light palette references at the dark palette, or mirrors BOOTH\'s own colors', () => {
  const css = generate(
    ':root { --charcoal-color-text-default: var(--charcoal-color-light-neutral-90);' +
      ' --charcoal-color-background-default: var(--charcoal-color-light-booth-neutral-0);' +
      ' --charcoal-color-brand: var(--charcoal-color-light-booth-red-50) }',
  );
  expect(css).toContain('--charcoal-color-text-default: var(--charcoal-color-dark-neutral-90)');
  expect(css).toContain('--charcoal-color-background-default: rgb(31 31 31)');
  // A vivid accent has nothing to mirror, so its declaration is left alone.
  expect(css).not.toContain('--charcoal-color-brand');
});

it('leaves the palettes themselves, real shadows and unrelated properties alone', () => {
  expect(
    generate(
      ':root { --charcoal-color-light-red-0: #fff; --charcoal-color-dark-red-0: #1f1f1f }' +
        ' .s { box-shadow: 0 2px 8px rgba(0, 0, 0, 0.16); width: 10px }',
    ),
  ).toBe('');
});

it('darkens light shadows that BOOTH draws dividers with', () => {
  // The header's bottom line and section tops on booth.pm (2026-12-05).
  expect(generate('.header { box-shadow: 0 -1px 0 0 #e6e8eb inset }')).toBe(
    '.header { box-shadow: 0 -1px 0 0 rgb(42 43 46) inset }',
  );
  expect(generate('.x { --tw-shadow-color: #e6e8eb }')).toBe('.x { --tw-shadow-color: rgb(42 43 46) }');
});

it('names the color role of each property', () => {
  expect(roleOfProperty('background')).toBe('background');
  expect(roleOfProperty('border-top-color')).toBe('border');
  expect(roleOfProperty('outline-color')).toBe('border');
  expect(roleOfProperty('color')).toBe('text');
  expect(roleOfProperty('--charcoal-background1')).toBe('background');
  expect(roleOfProperty('--charcoal-text4')).toBe('text');
  expect(roleOfProperty('--charcoal-border-default')).toBe('border');
  expect(roleOfProperty('--charcoal-brand-press')).toBeNull();
  expect(roleOfProperty('--shop-theme-contents-color')).toBe('background');
  expect(roleOfProperty('--shop-theme-link-color')).toBe('text');
  expect(roleOfProperty('--shop-theme-price-color')).toBeNull();
  expect(roleOfProperty('box-shadow')).toBe('border');
  expect(roleOfProperty('--tw-shadow')).toBe('border');
  expect(roleOfProperty('width')).toBeNull();
});

it('drops @import, which a constructed stylesheet cannot hold, and converts the rest', () => {
  expect(generate('@import url("https://fonts.test/font.css"); .a { color: #000 }')).toBe(
    '.a { color: rgb(230 230 230) }',
  );
});

it('converts a shorthand holding var(), which the CSSOM cannot split into its sides', () => {
  // Chrome's cssText for Tailwind's border-border500 on BOOTH's search filter button (2026-12-05).
  // happy-dom drops such a declaration while parsing, so the text is given directly.
  const chromeCssText = '--tw-border-opacity: 1; border-color: rgb(213 217 222/var(--tw-border-opacity));';
  expect(darkDeclarations(chromeCssText, palette)).toEqual([
    'border-color: rgb(54 57 62 / var(--tw-border-opacity))',
  ]);
});

it('converts Tailwind gradient colors kept in custom properties', () => {
  // Tailwind's from-white, behind the fade at the bottom of BOOTH's search panel.
  const css = generate(
    '.from-white { --tw-gradient-from: #fff var(--tw-gradient-from-position);' +
      ' --tw-gradient-to: #fff0 var(--tw-gradient-to-position) }',
  );
  expect(css).toContain('--tw-gradient-from: rgb(31 31 31) var(--tw-gradient-from-position)');
  expect(css).toContain('--tw-gradient-to: rgb(31 31 31 / 0) var(--tw-gradient-to-position)');
});

it('splits declarations only at top-level semicolons', () => {
  expect(declarationsOf('color: red; background: url("a;b") no-repeat; border: 1px solid rgb(0 0 0) !important;')).toEqual([
    { name: 'color', value: 'red', important: false },
    { name: 'background', value: 'url("a;b") no-repeat', important: false },
    { name: 'border', value: '1px solid rgb(0 0 0)', important: true },
  ]);
});
