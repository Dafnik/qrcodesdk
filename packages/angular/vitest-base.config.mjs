import {configDefaults, defineConfig} from 'vitest/config';

import {withPackageSummary} from '../../scripts/vitest-reporters.mjs';

// gets added to Angular's internal vitest.config.ts
export default defineConfig({
  test: {
    reporters: withPackageSummary(configDefaults.reporters, import.meta.url),
    coverage: {
      clean: false,
      include: ['src/**/*.{ts,tsx}'],
      provider: 'v8',
      reporter: [['json', {file: 'angular.json'}]],
      reportsDirectory: '../../.coverage/raw/angular',
    },
    unstubGlobals: true,
  },
});
