import {defineConfig} from 'vite-plus';
import {configDefaults} from 'vite-plus/test/config';

import {withPackageSummary} from '../../scripts/vitest-reporters.mjs';

export default defineConfig({
  pack: {
    entry: 'src/component-options.ts',
    dts: {
      generator: 'tsgo',
    },
    exports: true,
    fixedExtension: true,
    format: 'es',
    platform: 'neutral',
    sourcemap: true,
    target: 'es2020',
  },
  test: {
    reporters: withPackageSummary(configDefaults.reporters, import.meta.url),
    coverage: {
      clean: false,
      include: ['src/**/*.ts'],
      provider: 'v8',
      reporter: [['json', {file: 'component-options.json'}]],
      reportsDirectory: '../../.coverage/raw/component-options',
    },
  },
});
