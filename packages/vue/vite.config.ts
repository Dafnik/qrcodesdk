import {defineConfig} from 'vite-plus';

export default defineConfig({
  pack: {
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
      include: ['src/**/*.ts'],
      provider: 'v8',
      reporter: [['json', {file: 'vue.json'}]],
      reportsDirectory: '../../.coverage/raw/vue',
    },
    environment: 'jsdom',
    unstubGlobals: true,
  },
});
