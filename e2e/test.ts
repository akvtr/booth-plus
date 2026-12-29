import { readFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { resolve } from 'node:path';
import { chromium, firefox, test as base, type BrowserContext } from '@playwright/test';
import { installTemporaryAddon } from './firefoxAddon';

const PROJECT_ROOT = resolve(import.meta.dirname, '..');
// Where `wxt build` and `wxt build -b firefox` put the unpacked extensions.
const EXTENSION_PATHS = {
  chromium: resolve(PROJECT_ROOT, '.output/chrome-mv3'),
  firefox: resolve(PROJECT_ROOT, '.output/firefox-mv3'),
};
const readFixture = (name: string) => readFileSync(resolve(import.meta.dirname, 'fixtures', name), 'utf8');
const HEADER_FIXTURE = readFixture('header.html');
const HTML = 'text/html; charset=utf-8';
const CSS = 'text/css; charset=utf-8';

interface FixtureRoute {
  host: string;
  path: RegExp;
  contentType: string;
  body: (match: RegExpExecArray, url: URL) => string;
  headers?: Record<string, string>;
}

// Where the item-list fixture's pager goes.
const PAGER_SLOT = '<!-- pager -->';
const PAGED_LIST_PATH = '/ja/search/paged';
const PAGE_PARAMETER = 'page';
const PAGER_WITH_NEXT_PAGE = `<div class="pager"><nav><ul>
  <li class="current"><a class="nav-item">1</a></li>
  <li><a rel="next" class="nav-item" href="${PAGED_LIST_PATH}?${PAGE_PARAMETER}=2">2</a></li>
</ul></nav></div>`;

function itemListPage(pager: string): string {
  return HEADER_FIXTURE.replace('</main>', `${readFixture('itemList.html').replace(PAGER_SLOT, pager)}</main>`);
}

const WISH_LIST_PATH = '/ja/search/wishes';
// Page -> wish counts of its cards, in order. Item ids are the page number followed by the position.
const WISH_COUNTS: Readonly<Record<string, readonly number[]>> = { 1: [0, 10, 11, 1234], 2: [3], 3: [5], 4: [50] };
const wishItemId = (page: string, index: number) => Number(page) * 100 + index;

// Cards as BOOTH sends them, with an empty place for the wish button (observed 2026-12-29).
function wishCard(id: number): string {
  return `<li class="item-card l-card" data-product-id="${id}" data-product-brand="shop" data-product-name="Item ${id}">
    <div class="item-card__wrap"><a class="item-card__thumbnail" href="/ja/items/${id}"></a>
      <div class="l-item-card-favorite"><div class="js-item-card-wish-list-button" data-item-id="${id}"></div></div>
    </div></li>`;
}

// Page 1 fills in the wish buttons after it has loaded, as BOOTH's React does; fetched pages never do.
function wishListPage(page: string): string {
  const counts = WISH_COUNTS[page] ?? [];
  const next = Number(page) + 1;
  const nextLink = WISH_COUNTS[next] ? `<li><a rel="next" href="${WISH_LIST_PATH}?${PAGE_PARAMETER}=${next}">${next}</a></li>` : '';
  const results = `<div class="flex"><div class="w-[176px]">filters</div><div><div class="container"><div class="l-row l-market-grid"><div class="l-col">
    <div><ul class="l-cards-5cols">${counts.map((_count, index) => wishCard(wishItemId(page, index))).join('')}</ul></div>
    <div class="pager"><nav><ul><li class="current">${page}</li>${nextLink}</ul></nav></div>
  </div></div></div></div></div>
  <script>
    addEventListener('load', () => setTimeout(() => ${JSON.stringify(counts)}.forEach((count, index) => {
      const place = document.querySelectorAll('.js-item-card-wish-list-button')[index];
      place.innerHTML = '<button><div>' + (count || 'スキ！') + '</div></button>';
    }), 100));
  </script>`;
  return HEADER_FIXTURE.replace('</main>', `${results}</main>`);
}

function wishCountsJson(url: URL): string {
  const counts = Object.entries(WISH_COUNTS).flatMap(([page, pageCounts]) =>
    pageCounts.map((count, index) => [String(wishItemId(page, index)), count] as const),
  );
  const requested = new Set(url.searchParams.getAll('item_ids[]'));
  return JSON.stringify({ item_ids: [], wishlists_counts: Object.fromEntries(counts.filter(([id]) => requested.has(id))) });
}

// Checked in order; any other booth.pm page is the header fixture, and anything else is refused.
const FIXTURE_ROUTES: readonly FixtureRoute[] = [
  { host: 'booth.pm', path: /^\/static\/([\w-]+\.css)$/, contentType: CSS, body: ([, fileName]) => readFixture(fileName!) },
  { host: 'booth.pm', path: /^\/ja\/items\/?$/, contentType: HTML, body: () => itemListPage('') },
  // A list with a second page, for infinite scroll.
  {
    host: 'booth.pm',
    path: new RegExp(`^${PAGED_LIST_PATH}$`),
    contentType: HTML,
    body: (_match, url) =>
      url.searchParams.get(PAGE_PARAMETER) === '2' ? readFixture('itemListPage2.html') : itemListPage(PAGER_WITH_NEXT_PAGE),
  },
  { host: 'booth.pm', path: /^\/ja\/search\/sale-labels$/, contentType: HTML, body: () => readFixture('saleLabels.html') },
  // A list of four pages whose cards have wish counts.
  {
    host: 'booth.pm',
    path: new RegExp(`^${WISH_LIST_PATH}$`),
    contentType: HTML,
    body: (_match, url) => wishListPage(url.searchParams.get(PAGE_PARAMETER) ?? '1'),
  },
  {
    host: 'accounts.booth.pm',
    path: /^\/wish_lists\.json$/,
    contentType: 'application/json',
    body: (_match, url) => wishCountsJson(url),
    // Requested from booth.pm; BOOTH allows that origin (observed 2026-12-29).
    headers: { 'access-control-allow-origin': 'https://booth.pm', 'access-control-allow-credentials': 'true' },
  },
  { host: 'accounts.booth.pm', path: /^\/dashboard/, contentType: HTML, body: () => readFixture('cards.html') },
  { host: 'accounts.booth.pm', path: /^\/library/, contentType: HTML, body: () => readFixture('library.html') },
  { host: 'accounts.booth.pm', path: /^\/orders\/\d+/, contentType: HTML, body: () => readFixture('orderDetail.html') },
  {
    host: 'accounts.booth.pm',
    path: /^\/orders\/?$/,
    contentType: HTML,
    body: (_match, url) => readFixture(url.searchParams.get(PAGE_PARAMETER) === '2' ? 'ordersPage2.html' : 'orders.html'),
  },
  { host: 'manage.booth.pm', path: /^\//, contentType: HTML, body: () => readFixture('cards.html') },
];

function fixtureFor(url: URL): { contentType: string; body: string; headers?: Record<string, string> } | null {
  for (const route of FIXTURE_ROUTES) {
    const match = url.hostname === route.host ? route.path.exec(url.pathname) : null;
    if (match) return { contentType: route.contentType, body: route.body(match, url), headers: route.headers };
  }
  return url.hostname === 'booth.pm' ? { contentType: HTML, body: HEADER_FIXTURE } : null;
}

function freePort(): Promise<number> {
  return new Promise((resolvePort, reject) => {
    const server = createServer();
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const address = server.address();
      server.close(() => (typeof address === 'object' && address ? resolvePort(address.port) : reject(new Error('no port'))));
    });
  });
}

async function launchWithExtension(browserName: string): Promise<BrowserContext> {
  if (browserName === 'chromium') {
    // Extensions load only in a persistent context, and headless only on the "chromium" channel.
    return chromium.launchPersistentContext('', {
      channel: 'chromium',
      args: [
        `--disable-extensions-except=${EXTENSION_PATHS.chromium}`,
        `--load-extension=${EXTENSION_PATHS.chromium}`,
      ],
    });
  }
  if (browserName === 'firefox') {
    const port = await freePort();
    const browser = await firefox.launch({
      args: ['-start-debugger-server', String(port)],
      firefoxUserPrefs: {
        'devtools.debugger.remote-enabled': true,
        'devtools.debugger.prompt-connection': false,
      },
    });
    await installTemporaryAddon(port, EXTENSION_PATHS.firefox);
    const context = await browser.newContext();
    context.on('close', () => void browser.close());
    return context;
  }
  throw new Error(`No extension support for ${browserName}`);
}

/**
 * Pages run with the built extension loaded. BOOTH's pages are served from fixtures, so the tests
 * never reach the real site; any other request is refused.
 */
export const test = base.extend<{ context: BrowserContext }>({
  context: async ({ browserName }, use) => {
    const context = await launchWithExtension(browserName);
    await context.route('**/*', (route) => {
      const fixture = fixtureFor(new URL(route.request().url()));
      return fixture ? route.fulfill(fixture) : route.abort();
    });
    await use(context);
    await context.close();
  },
  page: async ({ context }, use) => {
    await use(context.pages()[0] ?? (await context.newPage()));
  },
});

export { expect } from '@playwright/test';
