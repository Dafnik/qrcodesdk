import {defineConfig} from 'vite-plus';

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
