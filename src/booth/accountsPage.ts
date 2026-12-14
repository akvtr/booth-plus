/**
 * Fetches a page under `sectionPath` on the accounts host. A signed-out session redirects to the sign-in
 * page, which would look like an empty section, so landing outside the section throws `createSignInError()`.
 */
export async function fetchAccountsDocument(
  path: string,
  sectionPath: string,
  createSignInError: () => Error,
): Promise<Document> {
  const response = await fetch(path, { credentials: 'include' });
  if (!response.ok) throw new Error(`Failed to load ${path}: HTTP ${response.status}`);
  if (!new URL(response.url).pathname.startsWith(sectionPath)) throw createSignInError();
  return new DOMParser().parseFromString(await response.text(), 'text/html');
}
