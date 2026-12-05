import {captureDownloads, mockCanvasRendering} from '@repo/core-testing';
import {renderToString} from '@vue/server-renderer';
import {mount} from '@vue/test-utils';
import {beforeEach, describe, expect, test, vi} from 'vite-plus/test';
import {createSSRApp, defineComponent, h, nextTick, reactive, ref} from 'vue';

import type {QRCodeCanvasOptions, QRCodePNGImageOptions} from '@qrcodesdk/browser';
import {canvasCenterImage} from '@qrcodesdk/browser';
import type {QRCodeSVGOptions} from '@qrcodesdk/core';
import {svgCenterImage} from '@qrcodesdk/core';
import {circle, diagonal, finder, rounded} from '@qrcodesdk/core/style';

import {
  QRCodeCanvas,
  type QRCodeDownloadHandle,
  QRCodeGIF,
  QRCodeJPEG,
  QRCodePNG,
  QRCodeSVG,
  QRCodeWebP,
} from '../src';

const svgOptions: QRCodeSVGOptions = {style: {moduleSize: 2, quietZone: 1}};
const imageOptions: QRCodePNGImageOptions = {
  style: {moduleSize: 2, quietZone: 1},
  accessibility: {alt: 'QR alt', ariaLabel: 'QR aria', title: 'QR title'},
};
const canvasOptions: QRCodeCanvasOptions = {style: {moduleSize: 2, quietZone: 1}};

describe('Vue QR code components', () => {
  beforeEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    mockCanvasRendering(vi);
  });

  test('renders SVG QR code output and forwards wrapper attributes', () => {
    const wrapper = mount(QRCodeSVG, {
      attrs: {class: 'qrcode'},
      props: {payload: 'HELLO', options: svgOptions},
    });
    const svg = wrapper.get('svg');

    expect(wrapper.classes()).toContain('qrcode');
    expect(svg.attributes('width')).toBe('46');
    expect(svg.attributes('height')).toBe('46');
  });

  test('renders numeric payload', () => {
    const wrapper = mount(QRCodeSVG, {props: {payload: 12_345, options: svgOptions}});

    expect(wrapper.findAll('svg path')).toHaveLength(2);
  });

  test('renders image QR code output with PNG data and accessibility attributes', () => {
    const wrapper = mount(QRCodePNG, {props: {payload: 'HELLO', options: imageOptions}});
    const image = wrapper.get('img');

    expect(image.attributes('src')).toMatch(/^data:image\/png;base64,/);
    expect(image.element.width).toBe(46);
    expect(image.element.height).toBe(46);
    expect(image.attributes('alt')).toBe('QR alt');
    expect(image.attributes('aria-label')).toBe('QR aria');
    expect(image.attributes('title')).toBe('QR title');
  });

  test.each([
    ['WebP', QRCodeWebP, 'webp', 'webp'],
    ['GIF', QRCodeGIF, 'gif', 'gif'],
    ['JPEG', QRCodeJPEG, 'jpeg', 'jpg'],
  ] as const)('renders and downloads %s image output', (_name, Component, type, extension) => {
    const downloads = captureDownloads(vi);
    const wrapper = mount(Component, {props: {payload: 'HELLO', options: imageOptions}});
    const image = wrapper.get('img');

    expect(image.attributes('src')?.startsWith(`data:image/${type};base64,`)).toBe(true);
    expect(image.element.width).toBe(46);
    expect(image.attributes('alt')).toBe('QR alt');

    (wrapper.vm as unknown as QRCodeDownloadHandle).download('qrcodesdk');
    expect(downloads).toEqual([
      {
        href: expect.stringMatching(new RegExp(`^data:image/${type};base64,`)),
        filename: `qrcodesdk.${extension}`,
      },
    ]);
  });

  test('passes matrix options and JPEG options to their renderers', () => {
    const options = {matrix: {version: 2}, style: {moduleSize: 2, quietZone: 1}} as const;
    const low = mount(QRCodeJPEG, {
      props: {payload: 'HELLO', options: {...options, quality: 10}},
    }).get('img');
    const high = mount(QRCodeJPEG, {
      props: {
        payload: 'HELLO',
        options: {...options, quality: 100, transparency: {matte: '#112233'}},
      },
    }).get('img');

    expect(low.element.width).toBe(54);
    expect(high.element.width).toBe(54);
    expect(low.attributes('src')).not.toBe(high.attributes('src'));
  });

  test('downloads image and SVG QR code output', async () => {
    const downloads = captureDownloads(vi);
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:qrcode-svg');
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
    const svg = mount(QRCodeSVG, {props: {payload: 'HELLO', options: svgOptions}});
    const image = mount(QRCodePNG, {props: {payload: 'HELLO', options: imageOptions}});

    // The SVG download revokes its object URL after a delay.
    vi.useFakeTimers({toFake: ['setTimeout']});
    (svg.vm as unknown as QRCodeDownloadHandle).download('qrcodesdk');
    (image.vm as unknown as QRCodeDownloadHandle).download('qrcodesdk');

    expect(downloads).toEqual([
      {href: 'blob:qrcode-svg', filename: 'qrcodesdk.svg'},
      {href: expect.stringMatching(/^data:image\/png;base64,/), filename: 'qrcodesdk.png'},
    ]);
    vi.runOnlyPendingTimers();
    vi.useRealTimers();
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:qrcode-svg');
  });

  test('renders canvas QR code output', () => {
    const wrapper = mount(QRCodeCanvas, {props: {payload: 'HELLO', options: canvasOptions}});
    const canvas = wrapper.get('canvas').element;

    expect(canvas.width).toBe(46);
    expect(canvas.height).toBe(46);
  });

  test('renders decorative defaults and labeled Canvas output', () => {
    const svg = mount(QRCodeSVG, {props: {payload: 'DECORATIVE'}});
    const canvas = mount(QRCodeCanvas, {
      props: {payload: 'LABELED', options: {accessibility: {title: 'Scan this code'}}},
    }).get('canvas');

    expect(svg.get('svg').attributes('aria-hidden')).toBe('true');
    expect(canvas.attributes('role')).toBe('img');
    expect(canvas.attributes('aria-label')).toBe('Scan this code');
  });

  test('passes styled options through SVG, image, and canvas components', () => {
    const styledOptions = {
      style: {
        moduleSize: 2,
        quietZone: 1,
        foreground: '#112233' as const,
        modules: diagonal({radius: 1}),
        finder: finder({ring: rounded({radius: 1}), center: circle(), color: '#445566'}),
      },
    };
    const svg = mount(QRCodeSVG, {props: {payload: 'STYLED', options: styledOptions}});
    const image = mount(QRCodePNG, {props: {payload: 'STYLED', options: styledOptions}});
    const canvas = mount(QRCodeCanvas, {props: {payload: 'STYLED', options: styledOptions}});

    expect(svg.findAll('svg path').map((path) => path.attributes('fill'))).toEqual([
      '#ffffff',
      '#445566',
      '#112233',
    ]);
    expect(image.find('img').exists()).toBe(true);
    expect(canvas.find('canvas').exists()).toBe(true);
  });

  test('passes prepared center images through every component', () => {
    const source = document.createElement('canvas');
    source.width = 4;
    source.height = 2;
    const svgSource = 'data:image/png;base64,cHJlcGFyZWQ=' as const;
    const svg = mount(QRCodeSVG, {
      props: {
        payload: 'CENTER IMAGE',
        options: {...svgOptions, centerImage: svgCenterImage(svgSource, {size: 0.2})},
      },
    });
    const image = mount(QRCodePNG, {
      props: {
        payload: 'CENTER IMAGE',
        options: {...imageOptions, centerImage: canvasCenterImage(source, {size: 0.2})},
      },
    });
    const canvas = mount(QRCodeCanvas, {
      props: {
        payload: 'CENTER IMAGE',
        options: {...canvasOptions, centerImage: canvasCenterImage(source, {size: 0.2})},
      },
    });

    expect(svg.get('svg image').attributes('href')).toBe(svgSource);
    expect(svg.find('svg mask').exists()).toBe(false);
    expect(image.find('img').exists()).toBe(true);
    expect(canvas.find('canvas').exists()).toBe(true);
  });

  test('replaces rendered image and canvas when props change', async () => {
    const image = mount(QRCodePNG, {props: {payload: 'HELLO', options: imageOptions}});
    const canvas = mount(QRCodeCanvas, {props: {payload: 'HELLO', options: canvasOptions}});
    const firstImage = image.get('img').element;
    const firstCanvas = canvas.get('canvas').element;

    await image.setProps({options: {style: {moduleSize: 3, quietZone: 1}}});
    await canvas.setProps({payload: 'WORLD'});
    await nextTick();

    expect(image.findAll('img')).toHaveLength(1);
    expect(image.get('img').element).not.toBe(firstImage);
    expect(image.get('img').element.width).toBe(69);
    expect(canvas.findAll('canvas')).toHaveLength(1);
    expect(canvas.get('canvas').element).not.toBe(firstCanvas);
  });

  test('keeps rendered output for new but equal options', async () => {
    const image = mount(QRCodePNG, {props: {payload: 'HELLO', options: {...imageOptions}}});
    const canvas = mount(QRCodeCanvas, {props: {payload: 'HELLO', options: {...canvasOptions}}});
    const svg = mount(QRCodeSVG, {props: {payload: 'HELLO', options: {...svgOptions}}});
    const firstImage = image.get('img').element;
    const firstCanvas = canvas.get('canvas').element;
    const firstSVG = svg.get('svg').element;

    await image.setProps({options: {...imageOptions, style: {...imageOptions.style}}});
    await canvas.setProps({options: {style: {moduleSize: 2, quietZone: 1}}});
    await svg.setProps({options: {style: {moduleSize: 2, quietZone: 1}}});

    expect(image.get('img').element).toBe(firstImage);
    expect(canvas.get('canvas').element).toBe(firstCanvas);
    expect(svg.get('svg').element).toBe(firstSVG);
  });

  test('re-renders options mutated in place', async () => {
    const options = reactive({style: {moduleSize: 2, quietZone: 1}});
    const canvas = mount(QRCodeCanvas, {props: {payload: 'HELLO', options}});
    const svg = mount(QRCodeSVG, {props: {payload: 'HELLO', options}});
    expect(canvas.get('canvas').element.width).toBe(46);

    options.style.moduleSize = 3;
    await nextTick();

    expect(canvas.get('canvas').element.width).toBe(69);
    expect(svg.get('svg').attributes('width')).toBe('69');
  });

  test('removes the previous output when rendering fails', async () => {
    const errors: unknown[] = [];
    const global = {config: {errorHandler: (error: unknown) => void errors.push(error)}};
    const image = mount(QRCodePNG, {props: {payload: 'HELLO', options: imageOptions}, global});
    const canvas = mount(QRCodeCanvas, {props: {payload: 'HELLO', options: canvasOptions}, global});
    const svg = mount(QRCodeSVG, {props: {payload: 'HELLO', options: svgOptions}, global});

    await image.setProps({payload: 'a'.repeat(3000)});
    await canvas.setProps({payload: 'a'.repeat(3000)});
    await svg.setProps({payload: 'a'.repeat(3000)});

    expect(errors).toEqual(
      Array.from({length: 3}, () => expect.objectContaining({code: 'PAYLOAD_TOO_LARGE'})),
    );
    expect(image.find('img').exists()).toBe(false);
    expect(canvas.find('canvas').exists()).toBe(false);
    expect(svg.find('svg').exists()).toBe(false);
  });

  test('stops browser rendering after unmount', async () => {
    const payload = ref('HELLO');
    const hostComponent = defineComponent({
      setup: () => () => h(QRCodeCanvas, {payload: payload.value, options: canvasOptions}),
    });
    const wrapper = mount(hostComponent);
    const host = wrapper.get('div').element;
    const replaceChildren = vi.spyOn(host, 'replaceChildren');

    wrapper.unmount();
    replaceChildren.mockClear();
    payload.value = 'WORLD';
    await nextTick();

    expect(replaceChildren).not.toHaveBeenCalled();
  });

  test('renders SVG but no browser elements during SSR', async () => {
    const svg = await renderToString(
      createSSRApp({render: () => h(QRCodeSVG, {payload: 'HELLO', options: svgOptions})}),
    );
    const image = await renderToString(
      createSSRApp({render: () => h(QRCodePNG, {payload: 'HELLO', options: imageOptions})}),
    );
    const canvas = await renderToString(
      createSSRApp({render: () => h(QRCodeCanvas, {payload: 'HELLO', options: canvasOptions})}),
    );

    expect(svg).toContain('<svg');
    expect(image).not.toContain('<img');
    expect(canvas).not.toContain('<canvas');
  });
});
