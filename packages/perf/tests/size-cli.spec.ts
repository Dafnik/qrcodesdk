import {expect, test} from 'vite-plus/test';

import {parseOptions} from '../src/size/cli.ts';

test('defaults to every bundler, or Vite with --check', () => {
  expect(parseOptions([]).bundlers).toEqual(['vite', 'esbuild', 'webpack']);
  expect(parseOptions(['--check']).bundlers).toEqual(['vite']);
});

test('rejects unknown bundlers', () => {
  expect(() => parseOptions(['--bundlers=vite,rollup'])).toThrow('Unknown bundler: rollup');
});

test('always needs Vite', () => {
  expect(() => parseOptions(['--bundlers=esbuild'])).toThrow('vite');
});

test.each([['--check'], ['--bundlers=vite,esbuild'], ['--only=svg']])(
  'rejects --update-baseline with %s before building',
  (flag) => {
    expect(() => parseOptions(['--update-baseline', flag])).toThrow('--update-baseline');
  },
);

test('selects scenarios with their baseline chains', () => {
  const ids = parseOptions(['--only=react-svg-styled']).only?.map((scenario) => scenario.id);
  expect(ids).toEqual(['react-empty', 'react-svg', 'react-svg-styled']);
});

test('rejects unknown scenarios', () => {
  expect(() => parseOptions(['--only=nope'])).toThrow('Unknown size scenario: nope');
});
