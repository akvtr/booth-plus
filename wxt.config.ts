import { defineConfig } from 'wxt';

export default defineConfig({
  // WXT defaults Firefox to MV2; the design targets MV3 on both browsers.
  manifestVersion: 3,
  zip: {
    // No version in the names, so releases/latest/download/<name> always serves the newest build.
    artifactTemplate: '{{name}}-{{browser}}{{modeSuffix}}.zip',
    sourcesTemplate: '{{name}}-sources{{modeSuffix}}.zip',
  },
  manifest: {
    name: 'Booth Plus',
    description: 'Unofficial extension that makes searching BOOTH for VRChat assets easier.',
    permissions: ['storage'],
    host_permissions: ['*://booth.pm/*', '*://*.booth.pm/*'],
    browser_specific_settings: {
      gecko: {
        // Placeholder: replace with the final add-on ID before publishing to AMO.
        id: 'booth-plus@example.invalid',
        // Nothing leaves the browser; AMO requires this to be declared explicitly.
        data_collection_permissions: { required: ['none'] },
      },
    },
  },
});
