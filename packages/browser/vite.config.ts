import {defineConfig} from 'vite-plus';
import {playwright} from 'vite-plus/test/browser-playwright';

export default defineConfig({
  pack: {
    entry: [
      'src/index.ts',
      'src/canvas.ts',
      'src/download.ts',
      'src/gif.ts',
      'src/jpeg.ts',
      'src/png.ts',
      'src/webp.ts',
    ],
    dts: {
      generator: 'tsgo',
    },
    exports: true,
    fixedExtension: true,
    format: 'es',
    platform: 'browser',
    target: 'es2020',
  },
  test: {
    browser: {
      enabled: true,
      headless: true,
      provider: playwright(),
      instances: [{browser: 'chromium'}],
    },
    coverage: {
      clean: false,
      include: ['src/**/*.{ts,tsx}'],
      provider: 'v8',
      reporter: [['json', {file: 'browser.json'}]],
      reportsDirectory: '../../.coverage/raw/browser',
    },
  },
});
