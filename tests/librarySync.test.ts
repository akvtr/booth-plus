import { describe, expect, it, vi } from 'vitest';
import {
  extractLibraryItemIds,
  extractLibraryItems,
  getLibrarySectionKind,
  LIBRARY_REQUEST_INTERVAL_MS,
  syncLibrary,
} from '@/src/features/ownedItems/librarySync';

function libraryPage(ids: number[], hasNext: boolean): Document {
  // Each library entry links to its item twice (thumbnail and title), as observed on 2026-12-05.
  const links = ids
    .map((id) => `<a href="https://booth.pm/en/items/${id}"></a><a href="https://booth.pm/en/items/${id}"> Item ${id} </a>`)
    .join('');
  const pager = hasNext ? '<a rel="next" href="?page=2"></a>' : '';
  return new DOMParser().parseFromString(`<main>${links}</main>${pager}`, 'text/html');
}

it('extracts unique item ids', () => {
  expect(extractLibraryItemIds(libraryPage([1, 2], false))).toEqual([1, 2]);
});

it('extracts item names from the title links', () => {
  expect(extractLibraryItems(libraryPage([1, 2], false))).toEqual([
    { id: 1, name: 'Item 1' },
    { id: 2, name: 'Item 2' },
  ]);
});

describe('syncLibrary', () => {
  it('walks pages of every section, then the avatar-filtered sections', async () => {
    const pages: Record<string, Document> = {
      '/library?page=1': libraryPage([1, 2], true),
      '/library?page=2': libraryPage([3], false),
      '/library/gifts?page=1': libraryPage([], true),
      '/library/free_downloads?page=1': libraryPage([2, 4], false),
      '/library?category=3D+Characters&page=1': libraryPage([3], false),
      '/library/gifts?category=3D+Characters&page=1': libraryPage([], false),
      '/library/free_downloads?category=3D+Characters&page=1': libraryPage([4, 3], false),
    };
    const fetchDocument = vi.fn(async (path: string) => {
      const page = pages[path];
      if (!page) throw new Error(`unexpected ${path}`);
      return page;
    });
    const wait = vi.fn(async () => {});

    const result = await syncLibrary({ fetchDocument, wait });

    expect(result.owned).toEqual({ bought: [1, 2, 3], gift: [], free: [2, 4] });
    expect(result.avatars).toEqual([
      { id: 3, name: 'Item 3' },
      { id: 4, name: 'Item 4' },
    ]);
    expect(fetchDocument.mock.calls.map(([path]) => path)).toEqual(Object.keys(pages));
    // Every request except the first is spaced out.
    expect(wait).toHaveBeenCalledTimes(6);
    expect(wait).toHaveBeenCalledWith(LIBRARY_REQUEST_INTERVAL_MS);
  });

  it('propagates fetch errors so a partial result never replaces the owned list', async () => {
    await expect(
      syncLibrary({ fetchDocument: async () => Promise.reject(new Error('x')), wait: async () => {} }),
    ).rejects.toThrow('x');
  });
});

it('treats a redirect away from the library as signed out', async () => {
  const { fetchLibraryDocument, LibrarySignInRequiredError } = await import(
    '@/src/features/ownedItems/librarySync'
  );
  const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue({
    ok: true,
    url: 'https://accounts.booth.pm/users/sign_in',
    text: async () => '<html></html>',
  } as Response);
  await expect(fetchLibraryDocument('/library?page=1')).rejects.toBeInstanceOf(LibrarySignInRequiredError);
  fetchMock.mockRestore();
});

it.each([
  ['/library', 'bought'],
  ['/library/', 'bought'],
  ['/library/gifts', 'gift'],
  ['/library/free_downloads', 'free'],
  ['/settings', null],
])('section kind of %s is %s', (pathname, kind) => {
  expect(getLibrarySectionKind(pathname)).toBe(kind);
});
