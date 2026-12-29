import {defineConfig} from 'vite-plus';
import {configDefaults} from 'vite-plus/test/config';

import {withPackageSummary} from '../../scripts/vitest-reporters.mjs';

export default defineConfig({
  pack: {
    entry: {
      index: 'src/index.ts',
      matrix: 'src/matrix.ts',
      micro: 'src/micro.ts',
      rmqr: 'src/rmqr.ts',
      segmenter: 'src/segmenter.ts',
      'structured-append': 'src/structured-append.ts',
      kanji: 'src/kanji.ts',
      svg: 'src/svg.ts',
      style: 'src/style/index.ts',
      text: 'src/text.ts',
      error: 'src/error.ts',
      internal: 'src/internal.ts',
      'internal/gif': 'src/internal-gif.ts',
      'internal/jpeg': 'src/internal-jpeg.ts',
      'internal/raster': 'src/internal-raster.ts',
      'internal/webp': 'src/internal-webp.ts',
      'internal/zlib': 'src/internal-zlib.ts',
      payload: 'src/payload.ts',
    },
    dts: {
      generator: 'tsgo',
    },
    exports: true,
    fixedExtension: true,
    format: 'es',
    platform: 'neutral',
    sourcemap: true,
    target: 'es2020',
    inputOptions: {optimization: {inlineConst: {mode: 'all', pass: 2}}},
  },
  test: {
    reporters: withPackageSummary(configDefaults.reporters, import.meta.url),
    coverage: {
      clean: false,
      include: ['src/**/*.{ts,tsx}'],
      provider: 'v8',
      reporter: [['json', {file: 'core.json'}]],
      reportsDirectory: '../../.coverage/raw/core',
    },
  },
});
