import {captureDownloads, mockCanvasRendering} from '@repo/core-testing';
import {render as renderComponent, waitFor} from '@testing-library/svelte';
import {beforeEach, describe, expect, test, vi} from 'vite-plus/test';

import type {QRCodeCanvasOptions, QRCodePNGImageOptions} from '@qrcodesdk/browser';
import {canvasCenterImage} from '@qrcodesdk/browser';
import type {QRCodeSVGOptions} from '@qrcodesdk/core';
import {svgCenterImage} from '@qrcodesdk/core';
import {circle, diagonal, finder, rounded} from '@qrcodesdk/core/style';

import {
  QRCodeCanvas,
  QRCodeGIF,
  QRCodeJPEG,
  QRCodePNG,
  QRCodeSVG,
  QRCodeWebP,
} from '../src/lib/index.js';

const svgOptions: QRCodeSVGOptions = {style: {moduleSize: 2, quietZone: 1}};
const imageOptions: QRCodePNGImageOptions = {
  style: {moduleSize: 2, quietZone: 1},
  accessibility: {alt: 'QR alt', ariaLabel: 'QR aria', title: 'QR title'},
};
const canvasOptions: QRCodeCanvasOptions = {style: {moduleSize: 2, quietZone: 1}};

describe('Svelte QR code components', () => {
  beforeEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    mockCanvasRendering(vi);
  });

  test('renders SVG QR code output and forwards wrapper attributes', () => {
    const {container} = renderComponent(QRCodeSVG, {
      payload: 'HELLO',
      options: svgOptions,
      class: 'qrcode',
      'data-wrapper': 'svg',
    });
    const wrapper = renderedElement<HTMLDivElement>(container, 'div');
    const svg = renderedElement<SVGSVGElement>(container, 'svg');

    expect(wrapper.classList).toContain('qrcode');
    expect(wrapper.dataset['wrapper']).toBe('svg');
    expect(svg.getAttribute('width')).toBe('46');
    expect(svg.getAttribute('height')).toBe('46');
  });

  test('renders numeric payload', () => {
    const {container} = renderComponent(QRCodeSVG, {payload: 12_345, options: svgOptions});

    expect(container.querySelectorAll('svg path')).toHaveLength(2);
  });

  test('renders image QR code output with PNG data and accessibility attributes', async () => {
    const {container} = renderComponent(QRCodePNG, {payload: 'HELLO', options: imageOptions});

    await waitFor(() => expect(container.querySelector('img')).not.toBeNull());

    const image = renderedElement<HTMLImageElement>(container, 'img');
    expect(image.src).toMatch(/^data:image\/png;base64,/);
    expect(image.width).toBe(46);
    expect(image.height).toBe(46);
    expect(image.alt).toBe('QR alt');
    expect(image.getAttribute('aria-label')).toBe('QR aria');
    expect(image.title).toBe('QR title');
  });

  test.each([
    ['WebP', QRCodeWebP, 'webp', 'webp'],
    ['GIF', QRCodeGIF, 'gif', 'gif'],
    ['JPEG', QRCodeJPEG, 'jpeg', 'jpg'],
  ] as const)(
    'renders and downloads %s image output',
    async (_name, Component, type, extension) => {
      const downloads = captureDownloads(vi);
      // The format-specific options differ, so the union of components is narrowed to the
      // options they share.
      const {container, component} = renderComponent(Component as typeof QRCodeWebP, {
        payload: 'HELLO',
        options: imageOptions,
      });

      await waitFor(() => expect(container.querySelector('img')).not.toBeNull());

      const image = renderedElement<HTMLImageElement>(container, 'img');
      expect(image.src.startsWith(`data:image/${type};base64,`)).toBe(true);
      expect(image.width).toBe(46);
      expect(image.alt).toBe('QR alt');

      component.download('qrcodesdk');
      expect(downloads).toEqual([
        {
          href: expect.stringMatching(new RegExp(`^data:image/${type};base64,`)),
          filename: `qrcodesdk.${extension}`,
        },
      ]);
    },
  );

  test('passes matrix options and JPEG options to their renderers', async () => {
    const options = {matrix: {version: 2}, style: {moduleSize: 2, quietZone: 1}} as const;
    const low = renderComponent(QRCodeJPEG, {
      payload: 'HELLO',
      options: {...options, quality: 10},
    });
    const high = renderComponent(QRCodeJPEG, {
      payload: 'HELLO',
      options: {...options, quality: 100, transparency: {matte: '#112233'}},
    });

    await waitFor(() => expect(high.container.querySelector('img')).not.toBeNull());

    const lowImage = renderedElement<HTMLImageElement>(low.container, 'img');
    const highImage = renderedElement<HTMLImageElement>(high.container, 'img');
    expect(lowImage.width).toBe(54);
    expect(highImage.width).toBe(54);
    expect(lowImage.src).not.toBe(highImage.src);
  });

  test('downloads image and SVG QR code output', async () => {
    const downloads = captureDownloads(vi);
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:qrcode-svg');
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
    const svg = renderComponent(QRCodeSVG, {payload: 'HELLO', options: svgOptions});
    const image = renderComponent(QRCodePNG, {payload: 'HELLO', options: imageOptions});

    // The SVG download revokes its object URL after a delay.
    vi.useFakeTimers({toFake: ['setTimeout']});
    svg.component.download('qrcodesdk');
    image.component.download('qrcodesdk');

    expect(downloads).toEqual([
      {href: 'blob:qrcode-svg', filename: 'qrcodesdk.svg'},
      {href: expect.stringMatching(/^data:image\/png;base64,/), filename: 'qrcodesdk.png'},
    ]);
    vi.runOnlyPendingTimers();
    vi.useRealTimers();
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:qrcode-svg');
  });

  test('renders canvas QR code output', async () => {
    const {container} = renderComponent(QRCodeCanvas, {payload: 'HELLO', options: canvasOptions});

    await waitFor(() => expect(container.querySelector('canvas')).not.toBeNull());
    const canvas = renderedElement<HTMLCanvasElement>(container, 'canvas');
    expect(canvas.width).toBe(46);
    expect(canvas.height).toBe(46);
  });

  test('renders decorative defaults and labeled Canvas output', async () => {
    const svg = renderComponent(QRCodeSVG, {payload: 'DECORATIVE'});
    const canvas = renderComponent(QRCodeCanvas, {
      payload: 'LABELED',
      options: {accessibility: {title: 'Scan this code'}},
    });

    await waitFor(() => expect(canvas.container.querySelector('canvas')).not.toBeNull());

    expect(renderedElement<SVGSVGElement>(svg.container, 'svg').getAttribute('aria-hidden')).toBe(
      'true',
    );
    const canvasElement = renderedElement<HTMLCanvasElement>(canvas.container, 'canvas');
    expect(canvasElement.getAttribute('role')).toBe('img');
    expect(canvasElement.getAttribute('aria-label')).toBe('Scan this code');
  });

  test('passes styled options through SVG, image, and canvas components', async () => {
    const styledOptions = {
      style: {
        moduleSize: 2,
        quietZone: 1,
        foreground: '#112233' as const,
        modules: diagonal({radius: 1}),
        finder: finder({ring: rounded({radius: 1}), center: circle(), color: '#445566'}),
      },
    };
    const svg = renderComponent(QRCodeSVG, {payload: 'STYLED', options: styledOptions});
    const image = renderComponent(QRCodePNG, {payload: 'STYLED', options: styledOptions});
    const canvas = renderComponent(QRCodeCanvas, {payload: 'STYLED', options: styledOptions});

    await waitFor(() => {
      expect(image.container.querySelector('img')).not.toBeNull();
      expect(canvas.container.querySelector('canvas')).not.toBeNull();
    });

    expect(
      Array.from(svg.container.querySelectorAll('svg path')).map((path) =>
        path.getAttribute('fill'),
      ),
    ).toEqual(['#ffffff', '#445566', '#112233']);
  });

  test('passes prepared center images through every component', async () => {
    const source = document.createElement('canvas');
    source.width = 4;
    source.height = 2;
    const svgSource = 'data:image/png;base64,cHJlcGFyZWQ=' as const;
    const svg = renderComponent(QRCodeSVG, {
      payload: 'CENTER IMAGE',
      options: {...svgOptions, centerImage: svgCenterImage(svgSource, {size: 0.2})},
    });
    const image = renderComponent(QRCodePNG, {
      payload: 'CENTER IMAGE',
      options: {...imageOptions, centerImage: canvasCenterImage(source, {size: 0.2})},
    });
    const canvas = renderComponent(QRCodeCanvas, {
      payload: 'CENTER IMAGE',
      options: {...canvasOptions, centerImage: canvasCenterImage(source, {size: 0.2})},
    });

    await waitFor(() => {
      expect(image.container.querySelector('img')).not.toBeNull();
      expect(canvas.container.querySelector('canvas')).not.toBeNull();
    });

    expect(renderedElement<SVGImageElement>(svg.container, 'svg image').getAttribute('href')).toBe(
      svgSource,
    );
    expect(svg.container.querySelector('svg mask')).toBeNull();
  });

  test('replaces rendered image and canvas when props change', async () => {
    const image = renderComponent(QRCodePNG, {payload: 'HELLO', options: imageOptions});
    const canvas = renderComponent(QRCodeCanvas, {payload: 'HELLO', options: canvasOptions});

    await waitFor(() => {
      expect(image.container.querySelector('img')).not.toBeNull();
      expect(canvas.container.querySelector('canvas')).not.toBeNull();
    });

    const imageWrapper = renderedElement<HTMLDivElement>(image.container, 'div');
    const canvasWrapper = renderedElement<HTMLDivElement>(canvas.container, 'div');
    const firstImage = renderedElement<HTMLImageElement>(image.container, 'img');
    const firstCanvas = renderedElement<HTMLCanvasElement>(canvas.container, 'canvas');

    await image.rerender({options: {style: {moduleSize: 3, quietZone: 1}}});
    await canvas.rerender({payload: 'WORLD'});

    expect(imageWrapper.children).toHaveLength(1);
    expect(renderedElement<HTMLImageElement>(image.container, 'img')).not.toBe(firstImage);
    expect(renderedElement<HTMLImageElement>(image.container, 'img').width).toBe(69);
    expect(canvasWrapper.children).toHaveLength(1);
    expect(renderedElement<HTMLCanvasElement>(canvas.container, 'canvas')).not.toBe(firstCanvas);
  });

  test('keeps rendered output for new but equal options', async () => {
    const image = renderComponent(QRCodePNG, {payload: 'HELLO', options: {...imageOptions}});
    const canvas = renderComponent(QRCodeCanvas, {payload: 'HELLO', options: {...canvasOptions}});
    await waitFor(() => expect(canvas.container.querySelector('canvas')).not.toBeNull());
    const firstImage = renderedElement<HTMLImageElement>(image.container, 'img');
    const firstCanvas = renderedElement<HTMLCanvasElement>(canvas.container, 'canvas');

    await image.rerender({options: {...imageOptions, style: {...imageOptions.style}}});
    await canvas.rerender({options: {style: {moduleSize: 2, quietZone: 1}}});

    expect(renderedElement(image.container, 'img')).toBe(firstImage);
    expect(renderedElement(canvas.container, 'canvas')).toBe(firstCanvas);
  });

  test('removes the previous output when rendering fails', async () => {
    const image = renderComponent(QRCodePNG, {payload: 'HELLO', options: imageOptions});
    const canvas = renderComponent(QRCodeCanvas, {payload: 'HELLO', options: canvasOptions});
    await waitFor(() => expect(canvas.container.querySelector('canvas')).not.toBeNull());

    await expect(image.rerender({payload: 'a'.repeat(3000)})).rejects.toMatchObject({
      code: 'PAYLOAD_TOO_LARGE',
    });
    await expect(canvas.rerender({payload: 'a'.repeat(3000)})).rejects.toMatchObject({
      code: 'PAYLOAD_TOO_LARGE',
    });

    expect(image.container.querySelector('img')).toBeNull();
    expect(canvas.container.querySelector('canvas')).toBeNull();
  });

  test('destroys browser effects when unmounted', async () => {
    const rendered = renderComponent(QRCodeCanvas, {payload: 'HELLO', options: canvasOptions});
    const wrapper = renderedElement<HTMLDivElement>(rendered.container, 'div');
    const replaceChildren = vi.spyOn(wrapper, 'replaceChildren');

    rendered.unmount();
    replaceChildren.mockClear();
    await Promise.resolve();

    expect(replaceChildren).not.toHaveBeenCalled();
  });
});

function renderedElement<TElement extends Element>(
  container: HTMLElement,
  selector: string,
): TElement {
  const element = container.querySelector(selector);

  if (!element) {
    throw new Error(`Expected ${selector} to be rendered`);
  }

  return element as TElement;
}
