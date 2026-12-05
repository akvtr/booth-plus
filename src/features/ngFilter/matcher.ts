import type { NgRules } from '@/src/storage/items';

export type NgReason = { kind: 'shop'; value: string } | { kind: 'keyword'; value: string };

interface MatchTarget {
  shopSubdomain: string;
  name: string;
}

interface ComparableText {
  raw: string;
  normalized: string;
}

type KeywordTester = (text: ComparableText) => boolean;

const REGEX_LITERAL = /^\/(.+)\/([a-z]*)$/;

/** Folds full-width/half-width and case so "ＶＲＣ" matches "vrc". */
export function normalizeText(text: string): string {
  return text.normalize('NFKC').toLowerCase();
}

/** Returns null for empty or invalid patterns so one bad rule cannot break filtering. */
export function compileKeyword(pattern: string): KeywordTester | null {
  const trimmed = pattern.trim();
  if (trimmed === '') return null;

  const regexMatch = REGEX_LITERAL.exec(trimmed);
  if (regexMatch) {
    try {
      const [, source = '', flags = ''] = regexMatch;
      const regex = new RegExp(source, flags);
      return ({ raw }) => {
        regex.lastIndex = 0;
        return regex.test(raw);
      };
    } catch {
      return null;
    }
  }

  const needle = normalizeText(trimmed);
  return ({ normalized }) => normalized.includes(needle);
}

export function createNgMatcher(
  rules: Pick<NgRules, 'shopSubdomains' | 'keywords'>,
): (target: MatchTarget) => NgReason | null {
  const shops = new Set(rules.shopSubdomains.map((shop) => shop.toLowerCase()));
  const keywords = rules.keywords.flatMap((pattern) => {
    const test = compileKeyword(pattern);
    return test ? [{ pattern, test }] : [];
  });

  return (target) => {
    if (shops.has(target.shopSubdomain.toLowerCase())) {
      return { kind: 'shop', value: target.shopSubdomain };
    }
    const text = { raw: target.name, normalized: normalizeText(target.name) };
    const hit = keywords.find((keyword) => keyword.test(text));
    return hit ? { kind: 'keyword', value: hit.pattern } : null;
  };
}
