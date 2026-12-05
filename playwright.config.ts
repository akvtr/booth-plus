import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './e2e',
  // Kept apart from Vitest's *.test.ts and *.spec.ts files.
  testMatch: '**/*.e2e.ts',
  globalSetup: './e2e/globalSetup.ts',
  reporter: 'list',
  // e2e/test.ts launches each browser itself, with the extension loaded.
  projects: [
    { name: 'chromium', use: { browserName: 'chromium' } },
    { name: 'firefox', use: { browserName: 'firefox' } },
  ],
});
