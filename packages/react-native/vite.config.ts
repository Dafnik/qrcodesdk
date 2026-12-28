import {fileURLToPath} from 'node:url';
import {defineConfig} from 'vite-plus';
import {configDefaults} from 'vite-plus/test/config';

import {withPackageSummary} from '../../scripts/vitest-reporters.mjs';

const mock = (name: string) => fileURLToPath(new URL(`tests/mocks/${name}.tsx`, import.meta.url));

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
    // Core has no side effects. Without this, declarations keep bare imports of its internal entries.
    treeshake: {
      moduleSideEffects: [
        {test: /^@qrcodesdk\/core\/internal/, external: true, sideEffects: false},
      ],
    },
  },
  resolve: {
    // Host components stand in for the native views, so tests run in jsdom.
    alias: {
      'react-native-svg': mock('react-native-svg'),
      'react-native': mock('react-native'),
    },
  },
  test: {
    reporters: withPackageSummary(configDefaults.reporters, import.meta.url),
    coverage: {
      clean: false,
      include: ['src/**/*.{ts,tsx}'],
      provider: 'v8',
      reporter: [['json', {file: 'react-native.json'}]],
      reportsDirectory: '../../.coverage/raw/react-native',
    },
    environment: 'jsdom',
    unstubGlobals: true,
  },
});
