import { darkenValue, mirrorColor, parseColor, type ColorRole } from './colors';

/**
 * Reads charcoal's palette (pixiv's design system, used by BOOTH's newer markup) from the page.
 * charcoal ships a dark palette beside the light one with matching step names, but BOOTH only
 * defines the light theme and its own "booth-*" families have no dark counterparts.
 */
export interface Palette {
  // The value of `--charcoal-color-dark-<suffix>` when the page defines it.
  hasDark(suffix: string): boolean;
  // The value of `--charcoal-color-light-<suffix>`, or an empty string.
  light(suffix: string): string;
}

const LIGHT_PALETTE_REFERENCE = /var\(--charcoal-color-light-([a-z0-9-]+)\)/g;
const LIGHT_PALETTE_PREFIX = '--charcoal-color-light-';
// The palettes themselves are the source of truth; only what refers to them is rewritten.
const PALETTE_DEFINITION = /^--charcoal-color-(light|dark)-/;

export function paletteFromComputedStyle(style: CSSStyleDeclaration): Palette {
  return {
    hasDark: (suffix) => style.getPropertyValue(`--charcoal-color-dark-${suffix}`).trim() !== '',
    light: (suffix) => style.getPropertyValue(`${LIGHT_PALETTE_PREFIX}${suffix}`).trim(),
  };
}

/** Points light palette references at the dark palette, or mirrors the color where it has none. */
function swapPaletteReferences(value: string, palette: Palette): string {
  return value.replace(LIGHT_PALETTE_REFERENCE, (reference, suffix: string) => {
    if (palette.hasDark(suffix)) return `var(--charcoal-color-dark-${suffix})`;
    const color = parseColor(palette.light(suffix));
    return (color && mirrorColor(color)) ?? reference;
  });
}

/** How a property uses its color, or null for properties the dark theme leaves alone. */
export function roleOfProperty(name: string): ColorRole | null {
  if (name.startsWith('--')) {
    if (PALETTE_DEFINITION.test(name)) return null;
    // charcoal's older semantic tokens hold literal colors and are named after their use.
    // Tailwind keeps gradient colors in --tw-gradient-from, --tw-gradient-to and --tw-gradient-stops.
    // Shop themes paint their content panels and item cards with --shop-theme-contents-color.
    if (/background|surface|container|contents|bg|gradient/.test(name)) return 'background';
    if (/text|icon|link/.test(name)) return 'text';
    // Tailwind keeps shadow colors in --tw-shadow and --tw-shadow-color.
    if (/border|divider|shadow/.test(name)) return 'border';
    return null;
  }
  if (name.startsWith('background')) return 'background';
  if (['color', 'caret-color', '-webkit-text-fill-color', 'text-decoration-color', 'fill', 'stroke'].includes(name)) {
    return 'text';
  }
  if (/^(border|outline|column-rule)/.test(name)) return 'border';
  // BOOTH draws dividers with light inset shadows (the header's bottom line, section tops). As
  // borders, only their light colors change; real shadows are dark and stay as they are.
  if (name === 'box-shadow' || name === 'text-shadow') return 'border';
  return null;
}

interface Declaration {
  name: string;
  value: string;
  important: boolean;
}

const IMPORTANT_SUFFIX = /\s*!\s*important\s*$/i;

/**
 * The declarations as written, read from cssText. Iterating the style's properties would miss a
 * shorthand holding var(): the browser cannot split `border-color: rgb(… / var(--x))` into its
 * sides, so those come back empty and only the shorthand in cssText keeps the value.
 */
export function declarationsOf(cssText: string): Declaration[] {
  const declarations: Declaration[] = [];
  let depth = 0;
  let quote: string | null = null;
  let start = 0;
  const add = (end: number) => {
    const text = cssText.slice(start, end);
    const colon = text.indexOf(':');
    if (colon === -1) return;
    const value = text.slice(colon + 1);
    declarations.push({
      name: text.slice(0, colon).trim(),
      value: value.replace(IMPORTANT_SUFFIX, '').trim(),
      important: IMPORTANT_SUFFIX.test(value),
    });
  };
  for (let index = 0; index < cssText.length; index++) {
    const character = cssText[index]!;
    if (quote) {
      if (character === '\\') index++;
      else if (character === quote) quote = null;
    } else if (character === '"' || character === "'") quote = character;
    else if (character === '(') depth++;
    else if (character === ')') depth--;
    else if (character === ';' && depth === 0) {
      add(index);
      start = index + 1;
    }
  }
  add(cssText.length);
  return declarations;
}

/** The dark overrides for one rule's declarations, given as the rule's cssText. */
export function darkDeclarations(cssText: string, palette: Palette): string[] {
  const declarations: string[] = [];
  for (const { name, value, important } of declarationsOf(cssText)) {
    let dark = value.includes(LIGHT_PALETTE_PREFIX) ? swapPaletteReferences(value, palette) : value;
    const role = roleOfProperty(name);
    if (role) dark = darkenValue(dark, role);
    if (dark === value) continue;
    declarations.push(`${name}: ${dark}${important ? ' !important' : ''}`);
  }
  return declarations;
}

/** Group rules whose condition must wrap the generated rules too. */
function conditionOf(rule: CSSRule): string | null {
  if (rule instanceof CSSMediaRule) return `@media ${rule.conditionText}`;
  if (rule instanceof CSSSupportsRule) return `@supports ${rule.conditionText}`;
  return null;
}

/**
 * Builds a stylesheet that overrides only the colors of `rules`, with the same selectors and
 * conditions so it wins by coming later in the cascade, not by being more specific.
 */
export function generateDarkCss(rules: CSSRuleList, palette: Palette): string {
  const output: string[] = [];
  const visit = (list: CSSRuleList, conditions: string[]) => {
    for (const rule of Array.from(list)) {
      if (rule instanceof CSSStyleRule) {
        const declarations = darkDeclarations(rule.style.cssText, palette);
        if (declarations.length > 0) {
          const block = `${rule.selectorText} { ${declarations.join('; ')} }`;
          output.push(conditions.reduceRight((inner, condition) => `${condition} { ${inner} }`, block));
        }
        continue;
      }
      const condition = conditionOf(rule);
      // Other groups (@layer, @container, ...) are walked without their condition: losing a
      // condition only applies a color more widely, which is harmless for a color override.
      const nested = (rule as CSSGroupingRule).cssRules;
      if (nested) visit(nested, condition ? [...conditions, condition] : conditions);
    }
  };
  visit(rules, []);
  return output.join('\n');
}

// replaceSync skips @import with a console warning, so drop it first. Imported stylesheets are not
// converted; they are not among the page's <link> elements either.
const IMPORT_RULE = /@import[^;]*;/g;

/** Parses stylesheet text without applying it to the page. */
export function generateDarkCssFromText(text: string, palette: Palette): string {
  const sheet = new CSSStyleSheet();
  sheet.replaceSync(text.replace(IMPORT_RULE, ''));
  return generateDarkCss(sheet.cssRules, palette);
}
