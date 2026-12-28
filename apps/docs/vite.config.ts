import {defineConfig} from 'vite-plus';
import {configDefaults} from 'vite-plus/test/config';

import {withPackageSummary} from '../../scripts/vitest-reporters.mjs';

// Only the QR code explanation and dev tools tests run in Vitest: they import modules with imports
// that omit file extensions, which the Node test runner cannot resolve.
export default defineConfig({
  // The dev tools services use Angular's decorators.
  oxc: {decorator: {legacy: true}},
  test: {
    reporters: withPackageSummary(configDefaults.reporters, import.meta.url),
    include: ['src/components/explain/**/*.test.ts', 'src/libs/dev-tools/**/*.test.ts'],
  },
});
