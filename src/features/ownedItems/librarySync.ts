import { LIBRARY } from '@/src/booth/selectors';
import { parseItemId } from '@/src/booth/urls';
import type { OwnedItems, OwnedKind } from '@/src/storage/items';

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

/** Walks every page of every library section and returns owned item ids by section. */
export async function syncLibrary(dependencies: LibrarySyncDependencies): Promise<OwnedItems> {
  const found: Record<OwnedKind, Set<number>> = { bought: new Set(), gift: new Set(), free: new Set() };
  let foundCount = 0;
  let isFirstRequest = true;

  for (const { path: sectionPath, kind } of LIBRARY_SECTIONS) {
    for (let page = 1; page <= MAX_PAGES_PER_SECTION; page++) {
      if (!isFirstRequest) await dependencies.wait(LIBRARY_REQUEST_INTERVAL_MS);
      isFirstRequest = false;

      const document = await dependencies.fetchDocument(`${sectionPath}?page=${page}`);
      const ids = extractLibraryItemIds(document);
      for (const id of ids) {
        if (!found[kind].has(id)) foundCount++;
        found[kind].add(id);
      }
      dependencies.onProgress?.({ sectionPath, page, foundCount });

      if (ids.length === 0 || !document.querySelector(LIBRARY.nextPageLink)) break;
    }
  }
  return { bought: [...found.bought], gift: [...found.gift], free: [...found.free] };
}

export class LibrarySignInRequiredError extends Error {}

export async function fetchLibraryDocument(path: string): Promise<Document> {
  const response = await fetch(path, { credentials: 'include' });
  if (!response.ok) throw new Error(`Failed to load ${path}: HTTP ${response.status}`);
  // A signed-out session redirects to the sign-in page, which would look like an empty library.
  if (!new URL(response.url).pathname.startsWith('/library')) throw new LibrarySignInRequiredError();
  return new DOMParser().parseFromString(await response.text(), 'text/html');
}
