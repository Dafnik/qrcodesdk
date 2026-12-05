import {defineConfig} from 'vite-plus';
import {configDefaults} from 'vite-plus/test/config';

import {withPackageSummary} from '../../scripts/vitest-reporters.mjs';

export default defineConfig({
  test: {
    reporters: withPackageSummary(configDefaults.reporters, import.meta.url),
    include: ['tests/**/*.spec.ts'],
  },
});
