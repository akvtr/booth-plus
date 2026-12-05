import { itemJsonUrl, type BoothLanguage } from './urls';

// Category of avatar models ("3Dキャラクター"), observed on 2026-12-05.
export const AVATAR_CATEGORY_ID = 208;

// Subset of /items/{id}.json observed on 2026-12-05. Add fields only after checking real responses.
export interface ItemJson {
  id: number;
  name: string;
  description: string;
  price: string;
  is_adult: boolean;
  is_sold_out: boolean;
  is_end_of_sale: boolean;
  published_at: string;
  wish_lists_count: number;
  url: string;
  tags: { name: string; url: string }[];
  // `resized` is a 72x72 thumbnail; `original` is the full-size picture.
  images: { original: string; resized: string; caption: string | null }[];
  variations: { name: string | null; price: number; type: string }[];
  shop: { name: string; subdomain: string; url: string; thumbnail_url: string; verified: boolean };
}

const HTTP_NOT_FOUND = 404;

// Deleted or private items answer 404; callers treat them differently from transient failures.
export class ItemNotFoundError extends Error {}

export async function fetchItemJson(id: number, language?: BoothLanguage): Promise<ItemJson> {
  const response = await fetch(itemJsonUrl(id, language), {
    credentials: 'include',
    headers: { Accept: 'application/json' },
  });
  if (response.status === HTTP_NOT_FOUND) throw new ItemNotFoundError(`Item ${id} not found`);
  if (!response.ok) throw new Error(`Failed to fetch item ${id}: HTTP ${response.status}`);
  return (await response.json()) as ItemJson;
}
