import solid from '@solidjs/vite-plugin';
import {defineConfig} from 'vite-plus';
import {configDefaults} from 'vite-plus/test/config';

import {withPackageSummary} from '../../scripts/vitest-reporters.mjs';

export default defineConfig({
  plugins: [solid()],
  test: {
    reporters: withPackageSummary(configDefaults.reporters, import.meta.url),
    coverage: {
      clean: false,
      include: ['src/**/*.{ts,tsx}'],
      provider: 'v8',
      reporter: [['json', {file: 'solid.json'}]],
      reportsDirectory: '../../.coverage/raw/solid',
    },
    // The Solid plugin compiles JSX for the DOM in a jsdom project and for the server in a node
    // project, and resolves the matching builds of solid-js and @solidjs/web.
    projects: [
      {
        extends: true,
        test: {
          environment: 'jsdom',
          exclude: ['tests/**/*.ssr.spec.tsx'],
          include: ['tests/**/*.spec.tsx'],
          name: 'client',
          unstubGlobals: true,
        },
      },
      {
        extends: true,
        test: {environment: 'node', include: ['tests/**/*.ssr.spec.tsx'], name: 'server'},
      },
    ],
  },
});
