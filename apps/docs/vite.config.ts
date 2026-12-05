import {defineConfig} from 'vite-plus';
import {configDefaults} from 'vite-plus/test/config';

import {withPackageSummary} from '../../scripts/vitest-reporters.mjs';

// Only the QR code explanation tests run in Vitest: they import private core source modules
// with imports that omit file extensions, which the Node test runner cannot resolve.
export default defineConfig({
  test: {
    reporters: withPackageSummary(configDefaults.reporters, import.meta.url),
    include: ['src/components/explain/**/*.test.ts'],
  },
});
