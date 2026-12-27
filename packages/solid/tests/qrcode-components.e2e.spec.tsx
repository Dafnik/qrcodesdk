import {captureDownloads, mockCanvasRendering} from '@repo/core-testing';
import {Errored, createSignal, flush} from 'solid-js';
import {afterEach, beforeEach, describe, expect, test, vi} from 'vite-plus/test';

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
} from '../src/index.js';
import {cleanup, mount, renderedElement} from './render.js';

const svgOptions: QRCodeSVGOptions = {style: {moduleSize: 2, quietZone: 1}};
const imageOptions: QRCodePNGImageOptions = {
  style: {moduleSize: 2, quietZone: 1},
  accessibility: {alt: 'QR alt', ariaLabel: 'QR aria', title: 'QR title'},
};
const canvasOptions: QRCodeCanvasOptions = {style: {moduleSize: 2, quietZone: 1}};

describe('Solid QR code components', () => {
  beforeEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    mockCanvasRendering(vi);
  });

  afterEach(() => {
    cleanup();
  });

  test('renders SVG QR code output', () => {
    const container = mount(() => <QRCodeSVG payload="HELLO" options={svgOptions} />);
    const svg = renderedElement<SVGSVGElement>(container, 'svg');

    expect(svg.tagName.toLowerCase()).toBe('svg');
    expect(svg.getAttribute('width')).toBe('46');
    expect(svg.getAttribute('height')).toBe('46');
  });

  test('renders numeric payload', () => {
    const container = mount(() => <QRCodeSVG payload={12_345} options={svgOptions} />);
    const svg = renderedElement<SVGSVGElement>(container, 'svg');

    expect(svg.querySelectorAll('path')).toHaveLength(2);
  });

  test('renders image QR code output with PNG data and accessibility attributes', () => {
    const container = mount(() => <QRCodePNG payload="HELLO" options={imageOptions} />);
    const image = renderedElement<HTMLImageElement>(container, 'img');

    expect(image.src).toMatch(/^data:image\/png;base64,/);
    expect(image.width).toBe(46);
    expect(image.height).toBe(46);
    expect(image.alt).toBe('QR alt');
    expect(image.getAttribute('aria-label')).toBe('QR aria');
    expect(image.title).toBe('QR title');
  });

  test('downloads image QR code output as PNG', () => {
    let imageQRCode: QRCodeDownloadHandle | undefined;
    const downloads = captureDownloads(vi);

    mount(() => (
      <QRCodePNG payload="HELLO" options={imageOptions} ref={(handle) => (imageQRCode = handle)} />
    ));
    imageQRCode?.download('qrcodesdk');

    expect(downloads).toEqual([
      {
        href: expect.stringMatching(/^data:image\/png;base64,/),
        filename: 'qrcodesdk.png',
      },
    ]);
  });

  test.each([
    ['WebP', QRCodeWebP, 'webp', 'webp'],
    ['GIF', QRCodeGIF, 'gif', 'gif'],
    ['JPEG', QRCodeJPEG, 'jpeg', 'jpg'],
  ] as const)('renders and downloads %s image output', (_name, Component, type, extension) => {
    let imageQRCode: QRCodeDownloadHandle | undefined;
    const downloads = captureDownloads(vi);
    const container = mount(() => (
      <Component payload="HELLO" options={imageOptions} ref={(handle) => (imageQRCode = handle)} />
    ));

    const image = renderedElement<HTMLImageElement>(container, 'img');
    expect(image.src.startsWith(`data:image/${type};base64,`)).toBe(true);
    expect(image.width).toBe(46);
    expect(image.alt).toBe('QR alt');

    imageQRCode?.download('qrcodesdk');
    expect(downloads).toEqual([
      {
        href: expect.stringMatching(new RegExp(`^data:image/${type};base64,`)),
        filename: `qrcodesdk.${extension}`,
      },
    ]);
  });

  test('passes matrix options and JPEG options to their renderers', () => {
    const options = {matrix: {version: 2}, style: {moduleSize: 2, quietZone: 1}} as const;
    const container = mount(() => (
      <>
        <QRCodeJPEG payload="HELLO" options={{...options, quality: 10}} id="low" />
        <QRCodeJPEG
          payload="HELLO"
          options={{...options, quality: 100, transparency: {matte: '#112233'}}}
          id="high"
        />
      </>
    ));

    expect(container.querySelectorAll('img')).toHaveLength(2);

    const low = renderedElement<HTMLImageElement>(container, '#low img');
    const high = renderedElement<HTMLImageElement>(container, '#high img');
    expect(low.width).toBe(54);
    expect(high.width).toBe(54);
    expect(low.src).not.toBe(high.src);
  });

  test('downloads SVG QR code output as SVG', () => {
    let svgQRCode: QRCodeDownloadHandle | undefined;
    const downloads = captureDownloads(vi);
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:qrcode-svg');
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});

    mount(() => (
      <QRCodeSVG payload="HELLO" options={svgOptions} ref={(handle) => (svgQRCode = handle)} />
    ));
    // The SVG download revokes its object URL after a delay.
    vi.useFakeTimers({toFake: ['setTimeout']});
    svgQRCode?.download('qrcodesdk');

    expect(downloads).toEqual([
      {
        href: 'blob:qrcode-svg',
        filename: 'qrcodesdk.svg',
      },
    ]);
    vi.runOnlyPendingTimers();
    vi.useRealTimers();
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:qrcode-svg');
  });

  test('downloads the current output after the props change', () => {
    let imageQRCode: QRCodeDownloadHandle | undefined;
    const downloads = captureDownloads(vi);
    const [payload, setPayload] = createSignal('HELLO');
    const toDataURL = vi.mocked(HTMLCanvasElement.prototype.toDataURL);

    mount(() => (
      <QRCodePNG
        payload={payload()}
        options={imageOptions}
        ref={(handle) => (imageQRCode = handle)}
      />
    ));
    const handle = imageQRCode;
    setPayload('WORLD');
    flush();
    toDataURL.mockClear();
    imageQRCode?.download('updated');

    // The handle is delivered once and reads the latest builder and renderer when called.
    expect(imageQRCode).toBe(handle);
    expect(downloads).toEqual([{href: 'data:image/png;base64,qrcode', filename: 'updated.png'}]);
    expect(toDataURL).toHaveBeenCalledOnce();
  });

  test('renders canvas QR code output', () => {
    const container = mount(() => <QRCodeCanvas payload="HELLO" options={canvasOptions} />);
    const canvas = renderedElement<HTMLCanvasElement>(container, 'canvas');

    expect(canvas.width).toBe(46);
    expect(canvas.height).toBe(46);
  });

  test('renders decorative defaults and labeled Canvas output', () => {
    const container = mount(() => (
      <>
        <QRCodeSVG payload="DECORATIVE" />
        <QRCodeCanvas payload="LABELED" options={{accessibility: {title: 'Scan this code'}}} />
      </>
    ));

    expect(renderedElement<SVGSVGElement>(container, 'svg').getAttribute('aria-hidden')).toBe(
      'true',
    );
    const canvas = renderedElement<HTMLCanvasElement>(container, 'canvas');
    expect(canvas.getAttribute('role')).toBe('img');
    expect(canvas.getAttribute('aria-label')).toBe('Scan this code');
  });

  test.each([
    ['svg', QRCodeSVG],
    ['PNG', QRCodePNG],
    ['WebP', QRCodeWebP],
    ['GIF', QRCodeGIF],
    ['JPEG', QRCodeJPEG],
    ['canvas', QRCodeCanvas],
  ] as const)('forwards ordinary div props for %s output', (_name, Component) => {
    const onClick = vi.fn();
    const container = mount(() => (
      <Component
        payload="PROPS"
        id="qrcode-wrapper"
        class="custom-class"
        style={{color: 'red'}}
        title="Wrapper title"
        data-purpose="download"
        aria-label="QR wrapper"
        onClick={onClick}
      />
    ));
    const wrapper = renderedElement<HTMLDivElement>(container, '#qrcode-wrapper');

    expect(wrapper.children).toHaveLength(1);
    wrapper.click();

    expect(wrapper.className).toBe('custom-class');
    expect(wrapper.style.color).toBe('red');
    expect(wrapper.title).toBe('Wrapper title');
    expect(wrapper.dataset.purpose).toBe('download');
    expect(wrapper.getAttribute('aria-label')).toBe('QR wrapper');
    expect(onClick).toHaveBeenCalledOnce();
    // The payload, options, and ref props are not forwarded as attributes.
    expect(wrapper.hasAttribute('payload')).toBe(false);
    expect(wrapper.hasAttribute('options')).toBe(false);
  });

  test('updates forwarded div props reactively', () => {
    const [className, setClassName] = createSignal('initial');
    const container = mount(() => (
      <>
        <QRCodeSVG payload="PROPS" id="svg" class={className()} />
        <QRCodePNG payload="PROPS" id="png" class={className()} />
      </>
    ));
    const svg = renderedElement<SVGSVGElement>(container, '#svg svg');
    const image = renderedElement<HTMLImageElement>(container, '#png img');

    setClassName('updated');
    flush();

    expect(renderedElement(container, '#svg').className).toBe('updated');
    expect(renderedElement(container, '#png').className).toBe('updated');
    // Changing a wrapper attribute does not render the QR code again.
    expect(renderedElement(container, '#svg svg')).toBe(svg);
    expect(renderedElement(container, '#png img')).toBe(image);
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
    const container = mount(() => (
      <>
        <QRCodeSVG payload="STYLED" options={styledOptions} />
        <QRCodePNG payload="STYLED" options={styledOptions} />
        <QRCodeCanvas payload="STYLED" options={styledOptions} />
      </>
    ));

    expect(container.querySelector('img')).not.toBeNull();
    expect(container.querySelector('canvas')).not.toBeNull();
    expect(
      Array.from(container.querySelectorAll('svg path')).map((path) => path.getAttribute('fill')),
    ).toEqual(['#ffffff', '#445566', '#112233']);
  });

  test('passes prepared center images through SVG, image, and canvas components', () => {
    const source = document.createElement('canvas');
    source.width = 4;
    source.height = 2;
    const svgSource = 'data:image/png;base64,cHJlcGFyZWQ=' as const;
    const [size, setSize] = createSignal(0.2);
    const container = mount(() => (
      <>
        <QRCodeSVG
          payload="CENTER IMAGE"
          options={{...svgOptions, centerImage: svgCenterImage(svgSource, {size: size()})}}
        />
        <QRCodePNG
          payload="CENTER IMAGE"
          options={{...imageOptions, centerImage: canvasCenterImage(source, {size: size()})}}
        />
        <QRCodeCanvas
          payload="CENTER IMAGE"
          options={{...canvasOptions, centerImage: canvasCenterImage(source, {size: size()})}}
        />
      </>
    ));

    const embeddedImage = renderedElement<SVGImageElement>(container, 'svg image');
    const firstImage = renderedElement<HTMLImageElement>(container, 'img');
    const firstCanvas = renderedElement<HTMLCanvasElement>(container, 'div > canvas');

    expect(embeddedImage.getAttribute('href')).toBe(svgSource);
    expect(container.querySelector('svg mask')).toBeNull();

    setSize(0.3);
    flush();

    expect(renderedElement<SVGImageElement>(container, 'svg image')).not.toBe(embeddedImage);
    expect(renderedElement<HTMLImageElement>(container, 'img')).not.toBe(firstImage);
    expect(renderedElement<HTMLCanvasElement>(container, 'div > canvas')).not.toBe(firstCanvas);
  });

  test('downloads prepared SVG and PNG center images', () => {
    const source = document.createElement('canvas');
    source.width = 2;
    source.height = 1;
    let svgQRCode: QRCodeDownloadHandle | undefined;
    let imageQRCode: QRCodeDownloadHandle | undefined;
    const downloads = captureDownloads(vi);
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:qrcode-center-image-svg');
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});

    mount(() => (
      <>
        <QRCodeSVG
          ref={(handle) => (svgQRCode = handle)}
          payload="CENTER IMAGE"
          options={{
            ...svgOptions,
            centerImage: svgCenterImage('data:image/png;base64,cHJlcGFyZWQ='),
          }}
        />
        <QRCodePNG
          ref={(handle) => (imageQRCode = handle)}
          payload="CENTER IMAGE"
          options={{...imageOptions, centerImage: canvasCenterImage(source)}}
        />
      </>
    ));

    // The SVG download revokes its object URL after a delay.
    vi.useFakeTimers({toFake: ['setTimeout']});
    svgQRCode?.download('center-image');
    imageQRCode?.download('center-image');

    expect(downloads).toEqual([
      {href: 'blob:qrcode-center-image-svg', filename: 'center-image.svg'},
      {href: 'data:image/png;base64,qrcode', filename: 'center-image.png'},
    ]);

    vi.runOnlyPendingTimers();
    vi.useRealTimers();
  });

  test('replaces existing rendered SVG when props change', () => {
    const [payload, setPayload] = createSignal('HELLO');
    const container = mount(() => <QRCodeSVG payload={payload()} options={svgOptions} />);
    const wrapper = renderedElement<HTMLDivElement>(container, 'div');
    const firstSvg = renderedElement<SVGSVGElement>(container, 'svg');
    const firstMarkup = firstSvg.outerHTML;

    setPayload('WORLD');
    flush();

    expect(wrapper.children).toHaveLength(1);
    expect(renderedElement(container, 'svg')).not.toBe(firstSvg);
    expect(renderedElement(container, 'svg').outerHTML).not.toBe(firstMarkup);
  });

  test('replaces existing rendered image when props change', () => {
    const [options, setOptions] = createSignal<QRCodePNGImageOptions>(imageOptions);
    const container = mount(() => <QRCodePNG payload="HELLO" options={options()} />);
    const wrapper = renderedElement<HTMLDivElement>(container, 'div');
    const firstImage = renderedElement<HTMLImageElement>(container, 'img');

    setOptions({style: {moduleSize: 3, quietZone: 1}});
    flush();

    const secondImage = renderedElement<HTMLImageElement>(container, 'img');

    expect(secondImage).not.toBe(firstImage);
    expect(wrapper.children).toHaveLength(1);
    expect(secondImage.width).toBe(69);
    expect(secondImage.height).toBe(69);
  });

  test('replaces existing rendered canvas when props change', () => {
    const [payload, setPayload] = createSignal('HELLO');
    const container = mount(() => <QRCodeCanvas payload={payload()} options={canvasOptions} />);
    const wrapper = renderedElement<HTMLDivElement>(container, 'div');
    const firstCanvas = renderedElement<HTMLCanvasElement>(container, 'canvas');

    setPayload('WORLD');
    flush();

    const secondCanvas = renderedElement<HTMLCanvasElement>(container, 'canvas');

    expect(secondCanvas).not.toBe(firstCanvas);
    expect(wrapper.children).toHaveLength(1);
    expect(secondCanvas.width).toBe(46);
    expect(secondCanvas.height).toBe(46);
  });

  test('keeps rendered output for new but equal options', () => {
    const svgRefSpy = vi.fn();
    const createOptions = () => ({
      image: {...imageOptions, matrix: {version: 2 as const}},
      canvas: {style: {moduleSize: 2, quietZone: 1}},
      svg: {style: {moduleSize: 2}},
    });
    const [options, setOptions] = createSignal(createOptions());
    const container = mount(() => (
      <>
        <QRCodePNG payload="HELLO" options={options().image} />
        <QRCodeCanvas payload="HELLO" options={options().canvas} />
        <QRCodeSVG payload="HELLO" options={options().svg} ref={svgRefSpy} />
      </>
    ));
    const image = renderedElement<HTMLImageElement>(container, 'img');
    const canvas = renderedElement<HTMLCanvasElement>(container, 'canvas');
    const svg = renderedElement<SVGSVGElement>(container, 'svg');
    expect(svgRefSpy).toHaveBeenCalledOnce();
    svgRefSpy.mockClear();

    setOptions(createOptions());
    flush();

    expect(renderedElement(container, 'img')).toBe(image);
    expect(renderedElement(container, 'canvas')).toBe(canvas);
    expect(renderedElement(container, 'svg')).toBe(svg);
    // The download handle is delivered only once.
    expect(svgRefSpy).not.toHaveBeenCalled();
  });

  test('removes the previous output when rendering fails', () => {
    const errors: unknown[] = [];
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const [payload, setPayload] = createSignal('HELLO');
    const container = mount(() => (
      <Errored
        fallback={(error) => {
          errors.push(error());
          return <p id="failed" />;
        }}>
        <QRCodePNG payload={payload()} options={imageOptions} id="wrapper" />
      </Errored>
    ));
    const wrapper = renderedElement<HTMLDivElement>(container, '#wrapper');
    expect(wrapper.querySelector('img')).not.toBeNull();

    setPayload('a'.repeat(3000));
    flush();

    expect(errors).toHaveLength(1);
    expect(errors[0]).toMatchObject({code: 'PAYLOAD_TOO_LARGE'});
    expect(container.querySelector('#failed')).not.toBeNull();
    expect(container.querySelector('img')).toBeNull();
    // The component cleared its wrapper before rendering, so even the detached wrapper is empty.
    expect(wrapper.children).toHaveLength(0);
  });

  test.each([
    ['image', QRCodePNG],
    ['canvas', QRCodeCanvas],
  ] as const)('clears the %s wrapper when the options become invalid', (_name, Component) => {
    const [options, setOptions] = createSignal({style: {moduleSize: 2}});
    const container = mount(() => (
      <Errored fallback={(error) => <p id="failed">{(error() as Error).name}</p>}>
        <Component payload="HELLO" options={options()} id="wrapper" />
      </Errored>
    ));
    const wrapper = renderedElement<HTMLDivElement>(container, '#wrapper');
    expect(wrapper.children).toHaveLength(1);

    setOptions({style: {moduleSize: -1}});
    flush();

    expect(container.querySelector('#failed')).not.toBeNull();
    // Even the detached wrapper no longer holds the previous QR code.
    expect(wrapper.children).toHaveLength(0);
  });

  describe.each([
    ['PNG', QRCodePNG, 'img'],
    ['WebP', QRCodeWebP, 'img'],
    ['GIF', QRCodeGIF, 'img'],
    ['JPEG', QRCodeJPEG, 'img'],
    ['canvas', QRCodeCanvas, 'canvas'],
    ['svg', QRCodeSVG, 'svg'],
  ] as const)('invalid options for %s output', (_name, Component, output) => {
    const valid = {style: {moduleSize: 2, quietZone: 1}};
    const invalid = {style: {moduleSize: -1}};

    function mountWithBoundary(initial: typeof valid | typeof invalid) {
      const errors: unknown[] = [];
      const [options, setOptions] = createSignal(initial);
      const container = mount(() => (
        <Errored
          fallback={(error) => {
            errors.push(error());
            return <p id="failed" />;
          }}>
          <Component payload="HELLO" options={options()} id="wrapper" />
        </Errored>
      ));
      return {container, errors, setOptions};
    }

    test('reach the error boundary on the initial render', () => {
      const {container, errors} = mountWithBoundary(invalid);

      expect(errors).toHaveLength(1);
      expect(errors[0]).toMatchObject({code: 'INVALID_OPTIONS'});
      expect(container.querySelector('#failed')).not.toBeNull();
      expect(container.querySelector('#wrapper')).toBeNull();
    });

    test('reach the error boundary on an update and remove the previous output', () => {
      const {container, errors, setOptions} = mountWithBoundary(valid);
      expect(container.querySelectorAll(output)).toHaveLength(1);
      expect(errors).toHaveLength(0);

      setOptions(invalid);
      flush();

      expect(errors).toHaveLength(1);
      expect(errors[0]).toMatchObject({code: 'INVALID_OPTIONS'});
      expect(container.querySelector('#failed')).not.toBeNull();
      expect(container.querySelector(output)).toBeNull();
    });

    test.each([
      ['initial', invalid],
      ['updated', valid],
    ] as const)('recover from invalid %s options', (_when, initial) => {
      const {container, setOptions} = mountWithBoundary(initial);
      setOptions(invalid);
      flush();
      expect(container.querySelector('#failed')).not.toBeNull();

      setOptions({style: {moduleSize: 3, quietZone: 1}});
      flush();

      expect(container.querySelector('#failed')).toBeNull();
      expect(container.querySelectorAll(output)).toHaveLength(1);
      expect(renderedElement(container, output).getAttribute('width')).toBe('69');
    });
  });
});
