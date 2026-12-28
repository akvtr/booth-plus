// Patterns sellers wrap around avatar names in item titles, taken from the most-wished
// "3Dキャラクター" items on 2026-12-05. Titles are NFKC-normalized first, so full-width forms match too.
const GENERIC_PHRASE =
  /(?:VRChat|VRC|VRM)?\s*(?:向け|想定|対応)?\s*(?:ギミック搭載)?\s*(?:オリジナル)?\s*3D\s*(?:モデル|アバター|model)|Original 3D model|オリジナル|VRChat\s*avatar|VRChatアバター/gi;
// 【】 holding any of these are labels or sale notices, not the name.
const DECORATIVE_BRACKET_WORD = /オリジナル|3D|モデル|アバター|VRC|VRM|対応|セール|SALE|限定|記念|model|avatar|販売|素体|割引|\d\s*(?:円|%)?\s*OFF|\d\/\d/i;
// "1/5まで", "12/25~1/5までセール" or "1000円OFF". The date's slash would otherwise be taken for a segment separator.
const SALE_NOTICE =
  /(?<!\d)(?:\d{4}\/)?\d{1,2}\/\d{1,2}(?!\d)日?(?:\s*[~〜-]\s*(?:\d{1,2}\/)?\d{1,2}(?!\d)日?)?(?:\s*まで(?:\s*セール中?)?)?|\d[\d,]*\s*(?:円|%)\s*OFF(?:\s*セール中?)?/gi;
const LENTICULAR_BRACKET = /【([^】]*)】/g;
const QUOTED_NAME = /[「『]([^」』]+)[」』]/;
const HASHTAG = /#\S+/g;
const VERSION = /\b[vV](?:er)?\.?\s?\d[\d.]*\b/g;
const SEGMENT_SEPARATOR = '/';
const NAME_CHARACTER = /[^\s\-/:・◆|]/;
const LETTER = /\p{L}/u;
const EDGE_PUNCTUATION = /^[\s\-/:・◆]+|[\s\-/:・◆]+$/g;
// "プラム -Plum-" -> "プラム": drops a romanized alias after a name that has non-ASCII characters.
const LATIN_ALIAS_SUFFIX = /^(.*?[^\x00-\x7F].*?)\s*[-(〈]\s*[A-Za-z][A-Za-z .]*\s*[-)〉]?$/;
const REPEATED_SPACES = /\s{2,}/g;

function removeDecorations(title: string): string {
  const bracketContents = [...title.matchAll(LENTICULAR_BRACKET)].map((match) => match[1] ?? '');
  const rest = title
    .replace(LENTICULAR_BRACKET, (_whole, content: string) => (DECORATIVE_BRACKET_WORD.test(content) ? ' ' : content))
    .replace(SALE_NOTICE, ' ')
    .replace(GENERIC_PHRASE, ' ');
  if (NAME_CHARACTER.test(rest)) return rest;
  // Everything outside brackets was boilerplate, as in "【くうた-Kuuta-】オリジナル3Dモデル".
  const named = bracketContents.find((content) => !DECORATIVE_BRACKET_WORD.test(content)) ?? bracketContents[0] ?? '';
  return named.replace(SALE_NOTICE, ' ').replace(GENERIC_PHRASE, ' ');
}

/**
 * Guesses the avatar's own name from its item title, e.g. "オリジナル3Dモデル「しなの」" -> "しなの".
 * Titles vary freely, so the result is only a default the user can rename; it never returns an empty string.
 */
export function shortenAvatarName(itemName: string): string {
  const normalized = itemName.normalize('NFKC').replace(HASHTAG, ' ').replace(VERSION, ' ');
  const core = QUOTED_NAME.exec(normalized)?.[1] ?? removeDecorations(normalized);
  const segment =
    core
      .split(SEGMENT_SEPARATOR)
      .map((part) => part.trim())
      .find((part) => LETTER.test(part)) ?? core;
  const trimmed = segment.replace(EDGE_PUNCTUATION, '');
  const name = (LATIN_ALIAS_SUFFIX.exec(trimmed)?.[1] ?? trimmed).replace(REPEATED_SPACES, ' ').trim();
  return name || itemName.trim();
}
