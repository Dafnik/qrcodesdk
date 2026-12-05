import {svelte} from '@sveltejs/vite-plugin-svelte';
import {svelteTesting} from '@testing-library/svelte/vite';
import {defineConfig} from 'vite-plus';
import {configDefaults} from 'vite-plus/test/config';

import {withPackageSummary} from '../../scripts/vitest-reporters.mjs';

export default defineConfig({
  plugins: [svelte(), svelteTesting()],
  test: {
    reporters: withPackageSummary(configDefaults.reporters, import.meta.url),
    coverage: {
      clean: false,
      include: ['src/**/*.{ts,svelte}'],
      provider: 'v8',
      reporter: [['json', {file: 'svelte.json'}]],
      reportsDirectory: '../../.coverage/raw/svelte',
    },
    environment: 'jsdom',
    unstubGlobals: true,
  },
});
