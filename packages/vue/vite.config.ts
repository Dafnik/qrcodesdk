import {fileURLToPath} from 'node:url';
import {defineConfig} from 'vite-plus';
import {configDefaults} from 'vite-plus/test/config';

import {withPackageSummary} from '../../scripts/vitest-reporters.mjs';

export default defineConfig({
  pack: {
    // Bundles the TypeScript source, so that source maps lead to it instead of the built helper.
    alias: {
      '@repo/component-options': fileURLToPath(
        new URL('../component-options/src/component-options.ts', import.meta.url),
      ),
    },
    dts: {
      generator: 'tsgo',
    },
    exports: true,
    fixedExtension: true,
    format: 'es',
    platform: 'neutral',
    target: 'es2020',
  },
  test: {
    reporters: withPackageSummary(configDefaults.reporters, import.meta.url),
    coverage: {
      clean: false,
      include: ['src/**/*.ts'],
      provider: 'v8',
      reporter: [['json', {file: 'vue.json'}]],
      reportsDirectory: '../../.coverage/raw/vue',
    },
    environment: 'jsdom',
    unstubGlobals: true,
  },
});
