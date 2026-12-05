import {defineConfig} from 'vite-plus';

export default defineConfig({
  pack: {
    // Declaration files cannot contain directives.
    banner: {js: "'use client';"},
    dts: {
      generator: 'tsgo',
    },
    exports: true,
    fixedExtension: true,
    format: 'es',
    platform: 'neutral',
    target: 'es2020',
  },
  test: {
    coverage: {
      clean: false,
      include: ['src/**/*.{ts,tsx}'],
      provider: 'v8',
      reporter: [['json', {file: 'react.json'}]],
      reportsDirectory: '../../.coverage/raw/react',
    },
    environment: 'jsdom',
    unstubGlobals: true,
  },
});
