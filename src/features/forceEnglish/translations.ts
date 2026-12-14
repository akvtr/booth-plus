// Japanese that English BOOTH leaves in its own interface (observed 2026-12-08 on /en, /en/search,
// /en/browse and /en/items). Text written by sellers or announced by BOOTH's operators is not here.

// Whole text nodes and attribute values, compared after trimming.
const EXACT_TRANSLATIONS: ReadonlyMap<string, string> = new Map([
  // Advanced search: the OR keyword field and its placeholder.
  ['いずれかのキーワード', 'Any of these keywords'],
  ['OR検索したいキーワード', 'Keywords for an OR search'],
  // Top page news box.
  ['その他の新しいお知らせを開く', 'Show more news'],
  ['お知らせ一覧', 'All news'],
  // Footer links.
  ['匿名配送について', 'About Anonymous Shipping'],
  ['イベント会場直接搬出サービス', 'Direct Shipping from Event Venues'],
  ['外部送信規律について', 'About External Data Transmission'],
  ['Support・Contact Us', 'Support / Contact Us'],
]);

interface PatternTranslation {
  pattern: RegExp;
  replacement: string;
}

// Text that carries a number or a name inside it.
const PATTERN_TRANSLATIONS: readonly PatternTranslation[] = [
  // Result count above search results: "Results 241,034 件".
  { pattern: /^Results ([\d,]+) 件$/, replacement: 'Results $1' },
  // Top page section headings: "3D Modelsの注目商品". Only English category names, so a seller's
  // item named like "春の注目商品" is left alone.
  { pattern: /^([A-Za-z0-9 &/(),-]+)の注目商品$/, replacement: 'Featured in $1' },
  // Tab titles of search and category pages.
  { pattern: /^(.+)に関する人気の同人グッズ([\d,]+)点を通販できる! - BOOTH$/, replacement: '$2 popular items for $1 - BOOTH' },
  { pattern: /^(.+)の人気の同人グッズ([\d,]+)点を通販 - BOOTH$/, replacement: '$2 popular items in $1 - BOOTH' },
];

// Every text above holds Japanese or the Japanese middle dot, so other text is skipped at once.
const JAPANESE_CHARACTER = /[　-ヿ㐀-鿿＀-￯]/;

/** English for one of BOOTH's untranslated strings, or null when the text is not one of them. */
export function translateLeftover(text: string): string | null {
  if (!JAPANESE_CHARACTER.test(text)) return null;
  const trimmed = text.trim();
  const exact = EXACT_TRANSLATIONS.get(trimmed);
  // Functions as replacements, so a "$" in a search keyword is kept as typed.
  if (exact !== undefined) return text.replace(trimmed, () => exact);
  for (const { pattern, replacement } of PATTERN_TRANSLATIONS) {
    if (pattern.test(trimmed)) {
      const translated = trimmed.replace(pattern, replacement);
      return text.replace(trimmed, () => translated);
    }
  }
  return null;
}
