// cspell:ignore Vnode
import {mockCanvasRendering} from '@repo/core-testing';
import {mount} from '@vue/test-utils';
import {beforeEach, describe, expect, test, vi} from 'vite-plus/test';
import {
  type Component,
  createApp,
  defineComponent,
  h,
  nextTick,
  onErrorCaptured,
  reactive,
} from 'vue';

import {
  automaticSegmenter,
  QRCodeCanvas,
  QRCodeGIF,
  QRCodeJPEG,
  QRCodePNG,
  QRCodeSVG,
  QRCodeWebP,
} from '../src';

type Options = {matrix?: {version?: number}; style: {moduleSize: number}};
type Input = {payload: string; options: Options};
type Change = (input: Input) => void;

const components: [name: string, component: Component][] = Object.entries({
  QRCodeSVG,
  QRCodePNG,
  QRCodeWebP,
  QRCodeGIF,
  QRCodeJPEG,
  QRCodeCanvas,
});

const failures: [name: string, code: string, fail: Change, recover: Change][] = [
  [
    'a payload error',
    'PAYLOAD_TOO_LARGE',
    (input) => (input.payload = 'a'.repeat(3000)),
    (input) => (input.payload = 'HELLO'),
  ],
  [
    'replaced renderer options',
    'INVALID_OPTIONS',
    (input) => (input.options = {style: {moduleSize: -1}}),
    (input) => (input.options = {style: {moduleSize: 2}}),
  ],
  [
    'renderer options mutated in place',
    'INVALID_OPTIONS',
    (input) => (input.options.style.moduleSize = -1),
    (input) => (input.options.style.moduleSize = 2),
  ],
  [
    'replaced matrix options',
    'INVALID_OPTIONS',
    (input) => (input.options = {matrix: {version: 99}, style: {moduleSize: 2}}),
    (input) => (input.options = {style: {moduleSize: 2}}),
  ],
  [
    'matrix options mutated in place',
    'INVALID_OPTIONS',
    (input) => (input.options.matrix = {version: 99}),
    (input) => (input.options.matrix = {}),
  ],
];

const cases = components.flatMap(([name, component]) =>
  failures.map(
    ([failure, code, fail, recover]) => [name, failure, component, code, fail, recover] as const,
  ),
);

/** Mounts components that share one input and records the errors that reach each handler. */
function mountCodes(shared: Component[]) {
  const input = reactive<Input>({payload: 'HELLO', options: {style: {moduleSize: 2}}});
  const captured: unknown[] = [];
  const handled: unknown[] = [];
  const updated = vi.fn();
  const parent = defineComponent({
    setup() {
      onErrorCaptured((error) => void captured.push(error));
      return () =>
        shared.map((component) => h(component, {...input, class: 'host', onVnodeUpdated: updated}));
    },
  });
  const wrapper = mount(parent, {
    global: {config: {errorHandler: (error: unknown) => void handled.push(error)}},
  });
  return {
    input,
    updated,
    codeCount: () => wrapper.findAll('svg, img, canvas').length,
    takeErrors: () => ({captured: captured.splice(0), handled: handled.splice(0)}),
  };
}

describe('Vue QR code components after a failed update', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    mockCanvasRendering(vi);
  });

  test.each(cases)(
    '%s removes the code for %s and recovers',
    async (_name, _failure, component, code, fail, recover) => {
      const {input, updated, codeCount, takeErrors} = mountCodes([component]);
      const error = expect.objectContaining({code});
      expect(codeCount()).toBe(1);

      for (let round = 0; round < 2; round++) {
        fail(input);
        await nextTick();
        expect(takeErrors()).toEqual({captured: [error], handled: [error]});
        expect(codeCount()).toBe(0);
        expect(updated.mock.calls.length).toBeLessThanOrEqual(1);
        updated.mockClear();

        // Recovers to exactly the previous input, so equal output must still be put back.
        recover(input);
        await nextTick();
        expect(takeErrors()).toEqual({captured: [], handled: []});
        expect(codeCount()).toBe(1);
        expect(updated.mock.calls.length).toBeLessThanOrEqual(1);
        updated.mockClear();
      }
    },
  );

  test.each(failures)(
    'removes the code of every component that shares %s',
    async (_failure, code, fail, recover) => {
      const {input, codeCount, takeErrors} = mountCodes(components.map(([, value]) => value));
      expect(codeCount()).toBe(6);

      fail(input);
      await nextTick();
      expect(takeErrors().handled).toEqual(
        Array.from({length: 6}, () => expect.objectContaining({code})),
      );
      expect(codeCount()).toBe(0);

      recover(input);
      await nextTick();
      expect(takeErrors().handled).toEqual([]);
      expect(codeCount()).toBe(6);
    },
  );

  test.each(components)('%s encodes and draws once per change', async (_name, component) => {
    const segmenter = vi.fn(automaticSegmenter);
    const draw = vi.mocked(HTMLCanvasElement.prototype.getContext);
    const options = {matrix: {segmenter}, style: {moduleSize: 2}};
    const wrapper = mount(component, {
      props: {payload: 'HELLO', options},
      global: {config: {errorHandler: () => {}}},
    });
    const encodesPerRender = segmenter.mock.calls.length;
    const drawsPerRender = draw.mock.calls.length;

    await wrapper.setProps({payload: 'WORLD'});
    await wrapper.setProps({options: {...options}});
    expect(segmenter).toHaveBeenCalledTimes(encodesPerRender * 2);
    expect(draw).toHaveBeenCalledTimes(drawsPerRender * 2);

    await wrapper.setProps({payload: 'a'.repeat(3000)});
    expect(draw).toHaveBeenCalledTimes(drawsPerRender * 2);
    await wrapper.setProps({payload: 'WORLD'});
    expect(draw).toHaveBeenCalledTimes(drawsPerRender * 3);
  });

  test.each(components)(
    '%s neither restores the code nor repeats the error when an attribute changes',
    async (_name, component) => {
      const handled: unknown[] = [];
      const wrapper = mount(component, {
        props: {payload: 'HELLO'},
        attrs: {class: 'first'},
        global: {config: {errorHandler: (error: unknown) => void handled.push(error)}},
      });

      await wrapper.setProps({payload: 'a'.repeat(3000)});
      await wrapper.setProps({class: 'second'});
      expect(handled).toEqual([expect.objectContaining({code: 'PAYLOAD_TOO_LARGE'})]);
      expect(wrapper.findAll('svg, img, canvas')).toHaveLength(0);

      await wrapper.setProps({payload: 'HELLO'});
      expect(wrapper.findAll('svg, img, canvas')).toHaveLength(1);
      expect(wrapper.classes()).toContain('second');
    },
  );

  // Without an error handler, development builds of Vue rethrow before they update the DOM. An error
  // in an effect also stops later effects of every app, so the other components cannot recover.
  test.each(failures)(
    'QRCodeSVG without an error handler removes the code for %s and recovers',
    async (_failure, code, fail, recover) => {
      vi.spyOn(console, 'warn').mockImplementation(() => {});
      const input = reactive<Input>({payload: 'HELLO', options: {style: {moduleSize: 2}}});
      const root = document.createElement('div');
      const app = createApp({render: () => h(QRCodeSVG as Component, {...input})});
      app.mount(root);
      const svg = root.innerHTML;

      for (let round = 0; round < 2; round++) {
        fail(input);
        await expect(nextTick()).rejects.toMatchObject({code});
        expect(root.querySelector('svg')).toBeNull();

        recover(input);
        await nextTick();
        expect(root.innerHTML).toBe(svg);
      }
      app.unmount();
    },
  );
});
