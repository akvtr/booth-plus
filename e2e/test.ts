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
  { host: 'accounts.booth.pm', path: /^\/dashboard/, contentType: HTML, body: () => readFixture('cards.html') },
  { host: 'accounts.booth.pm', path: /^\/library/, contentType: HTML, body: () => readFixture('library.html') },
  // Order detail pages too, where the purchase total must not appear.
  { host: 'accounts.booth.pm', path: /^\/orders/, contentType: HTML, body: () => readFixture('orders.html') },
  { host: 'manage.booth.pm', path: /^\//, contentType: HTML, body: () => readFixture('cards.html') },
];

function fixtureFor(url: URL): { contentType: string; body: string } | null {
  for (const route of FIXTURE_ROUTES) {
    const match = url.hostname === route.host ? route.path.exec(url.pathname) : null;
    if (match) return { contentType: route.contentType, body: route.body(match, url) };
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
