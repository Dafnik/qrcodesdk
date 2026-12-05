import {defineConfig} from 'vite-plus';

import packageJson from './package.json' with {type: 'json'};

export default defineConfig({
  pack: {
    define: {
      __QRCODESDK_CLI_VERSION__: JSON.stringify(packageJson.version),
    },
    dts: false,
    entry: {
      bin: './src/bin.ts',
    },
    exports: false,
    fixedExtension: true,
    format: 'es',
    platform: 'node',
    target: 'node22.12.0',
  },
  test: {
    coverage: {
      clean: false,
      include: ['src/**/*.{ts,tsx}'],
      provider: 'v8',
      reporter: [['json', {file: 'cli.json'}]],
      reportsDirectory: '../../.coverage/raw/cli',
    },
  },
});
