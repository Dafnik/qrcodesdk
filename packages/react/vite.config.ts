import {fileURLToPath} from 'node:url';
import {defineConfig} from 'vite-plus';
import {configDefaults} from 'vite-plus/test/config';

import {withPackageSummary} from '../../scripts/vitest-reporters.mjs';

// Server Components call the exports of these entries. Every other file is client code.
const serverEntries = new Set(['payload.mjs', 'style.mjs']);

export default defineConfig({
  pack: {
    entry: {
      index: 'src/index.ts',
      payload: 'src/payload.ts',
      style: 'src/style.ts',
    },
    // Bundles the TypeScript source, so that source maps lead to it instead of the built helper.
    alias: {
      '@repo/component-options': fileURLToPath(
        new URL('../component-options/src/component-options.ts', import.meta.url),
      ),
    },
    // Declaration files cannot contain directives.
    banner: ({fileName}) => (serverEntries.has(fileName) ? undefined : {js: "'use client';"}),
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
      include: ['src/**/*.{ts,tsx}'],
      provider: 'v8',
      reporter: [['json', {file: 'react.json'}]],
      reportsDirectory: '../../.coverage/raw/react',
    },
    environment: 'jsdom',
    unstubGlobals: true,
  },
});
