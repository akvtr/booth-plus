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
const HEADER_FIXTURE = readFileSync(resolve(import.meta.dirname, 'fixtures/header.html'), 'utf8');
const BOOTH_HOST = 'booth.pm';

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
 * Pages run with the built extension loaded. Every booth.pm page is the header fixture, so the
 * tests never reach the real site; any other request is refused.
 */
export const test = base.extend<{ context: BrowserContext }>({
  context: async ({ browserName }, use) => {
    const context = await launchWithExtension(browserName);
    await context.route('**/*', (route) => {
      const url = new URL(route.request().url());
      if (url.hostname !== BOOTH_HOST) return route.abort();
      return route.fulfill({ contentType: 'text/html; charset=utf-8', body: HEADER_FIXTURE });
    });
    await use(context);
    await context.close();
  },
  page: async ({ context }, use) => {
    await use(context.pages()[0] ?? (await context.newPage()));
  },
});

export { expect } from '@playwright/test';
