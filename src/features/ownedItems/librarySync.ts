import { LIBRARY } from '@/src/booth/selectors';
import { parseItemId } from '@/src/booth/urls';
import type { AvatarSummary, OwnedItems, OwnedKind } from '@/src/storage/items';

// Each library tab maps to how its items were obtained. Gifts listed here are ones received (they have downloads).
export const LIBRARY_SECTIONS: readonly { path: string; kind: OwnedKind }[] = [
  { path: '/library', kind: 'bought' },
  { path: '/library/gifts', kind: 'gift' },
  { path: '/library/free_downloads', kind: 'free' },
];

export function getLibrarySectionKind(pathname: string): OwnedKind | null {
  const normalized = pathname.replace(/\/+$/, '');
  return LIBRARY_SECTIONS.find((section) => section.path === normalized)?.kind ?? null;
}

// The library accepts a category filter its UI does not show (observed 2026-12-05). It lists owned
// avatars directly, so they need no per-item lookup. The Japanese label "3Dキャラクター" works as well.
export const LIBRARY_AVATAR_CATEGORY = '3D Characters';

// Keeps the sync to about one request per second so it never burdens BOOTH.
export const LIBRARY_REQUEST_INTERVAL_MS = 1000;

// Guards against an endless loop if BOOTH's pager ever links back to itself.
const MAX_PAGES_PER_SECTION = 500;

export function extractLibraryItemIds(root: ParentNode): number[] {
  const ids = new Set<number>();
  for (const link of root.querySelectorAll<HTMLAnchorElement>(LIBRARY.itemLink)) {
    const id = parseItemId(link.getAttribute('href') ?? '');
    if (id !== null) ids.add(id);
  }
  return [...ids];
}

/** Items on a library page with their names; each entry's title link carries the name. */
export function extractLibraryItems(root: ParentNode): AvatarSummary[] {
  const names = new Map<number, string>();
  for (const link of root.querySelectorAll<HTMLAnchorElement>(LIBRARY.itemLink)) {
    const id = parseItemId(link.getAttribute('href') ?? '');
    if (id === null) continue;
    const text = link.textContent?.trim() ?? '';
    // The thumbnail link has no text; keep the first non-empty one.
    if (!names.get(id)) names.set(id, text);
  }
  return [...names].map(([id, name]) => ({ id, name }));
}

export interface LibrarySyncProgress {
  sectionPath: string;
  page: number;
  foundCount: number;
}

export interface LibrarySyncDependencies {
  fetchDocument: (path: string) => Promise<Document>;
  wait: (milliseconds: number) => Promise<void>;
  onProgress?: (progress: LibrarySyncProgress) => void;
}

export interface LibrarySyncResult {
  owned: OwnedItems;
  avatars: AvatarSummary[];
}

/**
 * Walks every page of every library section, then the same sections filtered to avatars,
 * and returns owned item ids by section together with the owned avatars.
 */
export async function syncLibrary(dependencies: LibrarySyncDependencies): Promise<LibrarySyncResult> {
  let isFirstRequest = true;
  async function walkSection(
    sectionPath: string,
    filter: Record<string, string>,
    onPage: (document: Document, page: number) => number,
  ): Promise<void> {
    for (let page = 1; page <= MAX_PAGES_PER_SECTION; page++) {
      if (!isFirstRequest) await dependencies.wait(LIBRARY_REQUEST_INTERVAL_MS);
      isFirstRequest = false;

      const query = new URLSearchParams({ ...filter, page: String(page) });
      const document = await dependencies.fetchDocument(`${sectionPath}?${query}`);
      const itemCount = onPage(document, page);
      if (itemCount === 0 || !document.querySelector(LIBRARY.nextPageLink)) break;
    }
  }

  const found: Record<OwnedKind, Set<number>> = { bought: new Set(), gift: new Set(), free: new Set() };
  let foundCount = 0;
  for (const { path: sectionPath, kind } of LIBRARY_SECTIONS) {
    await walkSection(sectionPath, {}, (document, page) => {
      const ids = extractLibraryItemIds(document);
      for (const id of ids) {
        if (!found[kind].has(id)) foundCount++;
        found[kind].add(id);
      }
      dependencies.onProgress?.({ sectionPath, page, foundCount });
      return ids.length;
    });
  }

  const avatars = new Map<number, AvatarSummary>();
  for (const { path: sectionPath } of LIBRARY_SECTIONS) {
    await walkSection(sectionPath, { category: LIBRARY_AVATAR_CATEGORY }, (document) => {
      const items = extractLibraryItems(document);
      for (const item of items) if (!avatars.has(item.id)) avatars.set(item.id, item);
      return items.length;
    });
  }

  return {
    owned: { bought: [...found.bought], gift: [...found.gift], free: [...found.free] },
    avatars: [...avatars.values()],
  };
}

export class LibrarySignInRequiredError extends Error {}

export async function fetchLibraryDocument(path: string): Promise<Document> {
  const response = await fetch(path, { credentials: 'include' });
  if (!response.ok) throw new Error(`Failed to load ${path}: HTTP ${response.status}`);
  // A signed-out session redirects to the sign-in page, which would look like an empty library.
  if (!new URL(response.url).pathname.startsWith('/library')) throw new LibrarySignInRequiredError();
  return new DOMParser().parseFromString(await response.text(), 'text/html');
}
