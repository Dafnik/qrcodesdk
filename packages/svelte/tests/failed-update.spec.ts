import {mockCanvasRendering} from '@repo/core-testing';
import {fireEvent, render} from '@testing-library/svelte';
import {type Component, flushSync, mount, tick} from 'svelte';
import {beforeEach, describe, expect, test, vi} from 'vite-plus/test';

import {
  automaticSegmenter,
  type QRCodeBaseProps,
  QRCodeCanvas,
  QRCodeGIF,
  QRCodeJPEG,
  QRCodePNG,
  type QRCodeSegmenter,
  QRCodeSVG,
  QRCodeWebP,
} from '../src/lib/index.js';
import FailedUpdate from './FailedUpdate.svelte';

type Options = {
  matrix?: {version?: number; segmenter?: QRCodeSegmenter};
  style: {moduleSize: number};
};
type QRCodeComponent = Component<QRCodeBaseProps<Options>>;

const components = Object.entries({
  QRCodeSVG,
  QRCodePNG,
  QRCodeWebP,
  QRCodeGIF,
  QRCodeJPEG,
  QRCodeCanvas,
}) as unknown as [name: string, component: QRCodeComponent][];

type Harness = ReturnType<typeof render<typeof FailedUpdate>>['component'];
type Change = (harness: Harness) => void;

const failures: [name: string, code: string, fail: Change, recover: Change][] = [
  [
    'a payload error',
    'PAYLOAD_TOO_LARGE',
    (harness) => harness.setPayload('a'.repeat(3000)),
    (harness) => harness.setPayload('HELLO'),
  ],
  [
    'replaced renderer options',
    'INVALID_OPTIONS',
    (harness) => harness.replaceOptions({style: {moduleSize: -1}}),
    (harness) => harness.replaceOptions({style: {moduleSize: 2}}),
  ],
  [
    'renderer options mutated in place',
    'INVALID_OPTIONS',
    (harness) => harness.mutateOptions((options) => (options.style.moduleSize = -1)),
    (harness) => harness.mutateOptions((options) => (options.style.moduleSize = 2)),
  ],
  [
    'replaced matrix options',
    'INVALID_OPTIONS',
    (harness) => harness.replaceOptions({matrix: {version: 99}, style: {moduleSize: 2}}),
    (harness) => harness.replaceOptions({style: {moduleSize: 2}}),
  ],
  [
    'matrix options mutated in place',
    'INVALID_OPTIONS',
    (harness) => harness.mutateOptions((options) => (options.matrix = {version: 99})),
    (harness) => harness.mutateOptions((options) => (options.matrix = {})),
  ],
];

const cases = components.flatMap(([name, component]) =>
  failures.map(
    ([failure, code, fail, recover]) => [name, failure, component, code, fail, recover] as const,
  ),
);

const codes = (container: HTMLElement) => container.querySelectorAll('svg, img, canvas');

/** Applies a change and returns every error that it throws, now or in a later flush. */
async function apply(change: () => void): Promise<unknown[]> {
  const errors: unknown[] = [];
  for (const step of [() => flushSync(change), () => flushSync(), () => tick()]) {
    try {
      await step();
    } catch (error) {
      errors.push(error);
    }
  }
  return errors;
}

describe('Svelte QR code components after a failed update', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    mockCanvasRendering(vi);
  });

  test.each(cases)(
    '%s without a boundary removes the code for %s and recovers',
    async (_name, _failure, component, code, fail, recover) => {
      const {container, component: harness} = render(FailedUpdate, {components: [component]});
      const host = container.querySelector('#host');
      expect(codes(container)).toHaveLength(1);

      for (let round = 0; round < 2; round++) {
        expect(await apply(() => fail(harness))).toEqual([expect.objectContaining({code})]);
        expect(codes(container)).toHaveLength(0);

        // Recovers to exactly the previous input, so equal output must still be put back.
        expect(await apply(() => recover(harness))).toEqual([]);
        expect(codes(container)).toHaveLength(1);
        expect(container.querySelector('#host')).toBe(host);
      }
    },
  );

  test.each(cases)(
    '%s in a boundary removes the code for %s and recovers',
    async (_name, _failure, component, code, fail, recover) => {
      const onerror = vi.fn();
      const {
        container,
        component: harness,
        getByRole,
      } = render(FailedUpdate, {components: [component], onerror: (error) => onerror(error)});
      expect(codes(container)).toHaveLength(1);

      expect(await apply(() => fail(harness))).toEqual([]);
      expect(onerror.mock.calls).toEqual([[expect.objectContaining({code})]]);
      expect(codes(container)).toHaveLength(0);

      expect(await apply(() => recover(harness))).toEqual([]);
      await fireEvent.click(getByRole('button', {name: 'Reset'}));
      expect(codes(container)).toHaveLength(1);
      expect(onerror).toHaveBeenCalledTimes(1);
    },
  );

  test.each(failures)(
    'removes the code of every component that shares %s',
    async (_failure, code, fail, recover) => {
      const {container, component: harness} = render(FailedUpdate, {
        components: components.map(([, component]) => component),
      });
      expect(codes(container)).toHaveLength(6);

      for (let round = 0; round < 2; round++) {
        // Svelte stops flushing effects at the first uncaught error.
        expect(await apply(() => fail(harness))).toEqual([expect.objectContaining({code})]);
        expect(codes(container)).toHaveLength(0);

        expect(await apply(() => recover(harness))).toEqual([]);
        expect(codes(container)).toHaveLength(6);
      }
    },
  );

  test.each(components)('%s encodes and draws once per change', async (_name, component) => {
    const segmenter = vi.fn(automaticSegmenter);
    const draw = vi.mocked(HTMLCanvasElement.prototype.getContext);
    const options = {matrix: {segmenter}, style: {moduleSize: 2}};
    const {rerender} = render(component, {payload: 'HELLO', options});
    const encodesPerRender = segmenter.mock.calls.length;
    const drawsPerRender = draw.mock.calls.length;

    await rerender({payload: 'WORLD'});
    await rerender({payload: 'WORLD', options: {...options}});
    expect(segmenter).toHaveBeenCalledTimes(encodesPerRender * 2);
    expect(draw).toHaveBeenCalledTimes(drawsPerRender * 2);

    await expect(rerender({payload: 'a'.repeat(3000)})).rejects.toThrow();
    expect(draw).toHaveBeenCalledTimes(drawsPerRender * 2);
    await rerender({payload: 'WORLD'});
    expect(draw).toHaveBeenCalledTimes(drawsPerRender * 3);
  });

  test.each(components)(
    '%s surfaces an error of the first render once',
    async (name, component) => {
      const target = document.createElement('div');
      const props = {payload: 'HELLO', options: {style: {moduleSize: -1}}};
      let mountError: unknown;
      const errors = await apply(() => {
        try {
          mount(component, {target, props});
        } catch (error) {
          mountError = error;
        }
      });

      const expected = expect.objectContaining({code: 'INVALID_OPTIONS'});
      // Only SVG renders while mounting. The other components render in an effect.
      expect([mountError, errors]).toEqual(
        name === 'QRCodeSVG' ? [expected, []] : [undefined, [expected]],
      );
      expect(codes(target)).toHaveLength(0);
    },
  );
});
