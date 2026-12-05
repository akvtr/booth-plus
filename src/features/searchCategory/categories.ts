import { BOOTH_ORIGIN, getLanguage } from '@/src/booth/urls';

// BOOTH accepts the Japanese category name in every language and redirects to the localized one
// (observed 2026-12-05: /en/browse/3Dモデル -> /en/browse/3D%20Models).
export const THREE_D_MODELS_CATEGORY = '3Dモデル';

// The children of 3Dモデル in the order of BOOTH's own category filter (observed 2026-12-05).
export const THREE_D_MODEL_CATEGORIES = [
  '3Dキャラクター',
  '3D衣装',
  '3D髪型',
  '3D装飾品',
  '3D靴',
  '3D小道具',
  '3Dテクスチャ',
  '3Dツール・システム',
  '3Dモーション・アニメーション',
  '3D環境・ワールド',
  'VRoid',
  '3Dモデル（その他）',
] as const;

// BOOTH's top-level categories, in the order of its own category filter (observed 2026-12-05).
export const TOP_LEVEL_CATEGORIES = [
  '漫画',
  'イラスト',
  '小説・その他書籍',
  'グッズ',
  'ファッション',
  'アクセサリー',
  'フィギュア・ぬいぐるみ・ドール',
  THREE_D_MODELS_CATEGORY,
  '音楽',
  '音声作品',
  'ゲーム',
  'ソフトウェア・ハードウェア',
  '素材データ',
  '映像作品',
  '写真作品',
  'コスプレ',
  '絵画・アート作品',
] as const;

// The selection that leaves a search unnarrowed.
export const ALL_CATEGORIES = null;
export type SearchCategory = string | typeof ALL_CATEGORIES;

const BROWSE_PATH_PATTERN = /\/browse\/([^/]+)/;
// BOOTH's own search results, reached by a search without a category.
const UNNARROWED_SEARCH_PATH_PATTERN = /^\/(?:[a-z-]+\/)?(?:search(?:\/|$)|items\/?$)/;
const QUERY_PARAMETER = 'q';

/**
 * The category a page starts with: the one it browses, none on unnarrowed search results (so a
 * search made with "all categories" stays that way), and 3Dモデル elsewhere.
 */
export function initialCategory(pathname: string): SearchCategory {
  const browsed = BROWSE_PATH_PATTERN.exec(pathname)?.[1];
  if (browsed !== undefined) {
    try {
      return decodeURIComponent(browsed);
    } catch {
      return THREE_D_MODELS_CATEGORY;
    }
  }
  return UNNARROWED_SEARCH_PATH_PATTERN.test(pathname) ? ALL_CATEGORIES : THREE_D_MODELS_CATEGORY;
}

export function categorySearchUrl(query: string, category: SearchCategory, pathname: string): string {
  const language = getLanguage(pathname);
  if (category === ALL_CATEGORIES) {
    // The same URL BOOTH's own header search opens (observed 2026-12-05).
    return new URL(`/${language}/search/${encodeURIComponent(query)}`, BOOTH_ORIGIN).href;
  }
  const url = new URL(`/${language}/browse/${encodeURIComponent(category)}`, BOOTH_ORIGIN);
  url.searchParams.set(QUERY_PARAMETER, query);
  return url.href;
}
