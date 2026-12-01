import {defineConfig} from 'tsdown';

export default defineConfig({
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
});
