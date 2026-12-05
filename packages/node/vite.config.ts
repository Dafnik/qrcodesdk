import {defineConfig} from 'vite-plus';
import {configDefaults} from 'vite-plus/test/config';

import {withPackageSummary} from '../../scripts/vitest-reporters.mjs';

export default defineConfig(({mode}) => ({
  pack: {
    dts: {
      generator: 'tsgo',
    },
    exports: true,
    fixedExtension: true,
    format: 'es',
    platform: 'node',
    target: 'node22.0.0',
  },
  test: {
    reporters: withPackageSummary(configDefaults.reporters, import.meta.url),
    testTimeout: mode === 'coverage' ? 30_000 : undefined,
    coverage: {
      clean: false,
      include: ['src/**/*.{ts,tsx}'],
      provider: 'v8',
      reporter: [['json', {file: 'node.json'}]],
      reportsDirectory: '../../.coverage/raw/node',
    },
  },
}));
