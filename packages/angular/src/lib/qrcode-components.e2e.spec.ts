import {Component, PLATFORM_ID, input, viewChild} from '@angular/core';
import {ComponentFixture, TestBed} from '@angular/core/testing';
import {provideAnimations, provideNoopAnimations} from '@angular/platform-browser/animations';

import {captureDownloads, mockCanvasRendering} from '@repo/core-testing';
import {beforeEach, describe, expect, test, vi} from 'vitest';

import type {QRCodeCanvasOptions, QRCodePNGImageOptions} from '@qrcodesdk/browser';
import {canvasCenterImage} from '@qrcodesdk/browser';
import type {QRCodePayload, QRCodeSVGOptions} from '@qrcodesdk/core';
import {svgCenterImage} from '@qrcodesdk/core';
import {circle, diagonal, finder, rounded} from '@qrcodesdk/core/style';

import {QRCodeCanvas} from './QRCodeCanvas';
import {QRCodeGIF} from './QRCodeGIF';
import {QRCodeJPEG} from './QRCodeJPEG';
import {QRCodePNG} from './QRCodePNG';
import {QRCodeSVG} from './QRCodeSVG';
import {QRCodeWebP} from './QRCodeWebP';

@Component({
  selector: 'qrcode-svg-host',
  imports: [QRCodeSVG],
  template: '<qrcode-svg [payload]="payload()" [options]="options()" />',
})
class QRCodeSVGHost {
  readonly payload = input<QRCodePayload>('HELLO');
  readonly options = input<QRCodeSVGOptions>({style: {moduleSize: 2, quietZone: 1}});

  readonly svgQRCode = viewChild.required(QRCodeSVG);
}

const imageOptions: QRCodePNGImageOptions = {
  style: {moduleSize: 2, quietZone: 1},
  accessibility: {alt: 'QR alt', ariaLabel: 'QR aria', title: 'QR title'},
};

@Component({
  selector: 'qrcode-png-host',
  imports: [QRCodePNG],
  template: '<qrcode-png [payload]="payload()" [options]="options()" />',
})
class QRCodePNGHost {
  readonly payload = input<QRCodePayload>('HELLO');
  readonly options = input<QRCodePNGImageOptions>(imageOptions);

  readonly imageQRCode = viewChild.required(QRCodePNG);
}

@Component({
  selector: 'qrcode-webp-host',
  imports: [QRCodeWebP],
  template: '<qrcode-webp payload="HELLO" [options]="options" />',
})
class QRCodeWebPHost {
  readonly options = imageOptions;
  readonly imageQRCode = viewChild.required(QRCodeWebP);
}

@Component({
  selector: 'qrcode-gif-host',
  imports: [QRCodeGIF],
  template: '<qrcode-gif payload="HELLO" [options]="options" />',
})
class QRCodeGIFHost {
  readonly options = imageOptions;
  readonly imageQRCode = viewChild.required(QRCodeGIF);
}

@Component({
  selector: 'qrcode-jpeg-host',
  imports: [QRCodeJPEG],
  template: '<qrcode-jpeg payload="HELLO" [options]="options" />',
})
class QRCodeJPEGHost {
  readonly options = imageOptions;
  readonly imageQRCode = viewChild.required(QRCodeJPEG);
}

@Component({
  selector: 'qrcode-jpeg-options-host',
  imports: [QRCodeJPEG],
  template: `
    <qrcode-jpeg id="low" [options]="low" payload="HELLO" />
    <qrcode-jpeg id="high" [options]="high" payload="HELLO" />
  `,
})
class QRCodeJPEGOptionsHost {
  private readonly options = {matrix: {version: 2}, style: {moduleSize: 2, quietZone: 1}} as const;
  readonly low = {...this.options, quality: 10};
  readonly high = {...this.options, quality: 100, transparency: {matte: '#112233'}} as const;
}

@Component({
  selector: 'qrcode-canvas-host',
  imports: [QRCodeCanvas],
  template: '<qrcode-canvas [payload]="payload()" [options]="options()" />',
})
class QRCodeCanvasHost {
  readonly payload = input<QRCodePayload>('HELLO');
  readonly options = input<QRCodeCanvasOptions>({style: {moduleSize: 2, quietZone: 1}});
}

function getRenderedElement<TElement extends Element>(
  fixture: ComponentFixture<unknown>,
  selector: string,
): TElement {
  const element = fixture.nativeElement.querySelector(selector);

  if (!element) {
    throw new Error(`Expected ${selector} to be rendered`);
  }

  return element;
}

/** Makes a loop that waits for the host to become empty throw, because it would hang the suite. */
function failOnEndlessChildLoop(host: Element): void {
  let reads = 0;
  for (const property of ['firstChild', 'lastChild'] as const) {
    Object.defineProperty(host, property, {
      get() {
        reads += 1;
        if (reads > 100) throw new Error('The host is cleared in an endless loop');
        return Reflect.get(Node.prototype, property, host);
      },
    });
  }
}

describe('Angular QR code components', () => {
  beforeEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    TestBed.resetTestingModule();
    mockCanvasRendering(vi);
  });

  test('renders SVG QR code output', () => {
    const fixture = TestBed.createComponent(QRCodeSVGHost);

    fixture.detectChanges();

    const svg = getRenderedElement<SVGSVGElement>(fixture, 'svg');

    expect(svg.tagName.toLowerCase()).toBe('svg');
    expect(svg.getAttribute('width')).toBe('46');
    expect(svg.getAttribute('height')).toBe('46');
  });

  test('renders numeric payload', async () => {
    const fixture = TestBed.createComponent(QRCodeSVGHost);

    fixture.componentRef.setInput('payload', 12_345);
    await fixture.whenStable();

    const svg = getRenderedElement<SVGSVGElement>(fixture, 'svg');

    expect(svg.querySelectorAll('path')).toHaveLength(2);
  });

  test('renders image QR code output with PNG data and accessibility attributes', () => {
    const fixture = TestBed.createComponent(QRCodePNGHost);

    fixture.detectChanges();

    const image = getRenderedElement<HTMLImageElement>(fixture, 'img');

    expect(image.src).toMatch(/^data:image\/png;base64,/);
    expect(image.width).toBe(46);
    expect(image.height).toBe(46);
    expect(image.alt).toBe('QR alt');
    expect(image.getAttribute('aria-label')).toBe('QR aria');
    expect(image.title).toBe('QR title');
  });

  test('downloads image QR code output as PNG', () => {
    const fixture = TestBed.createComponent(QRCodePNGHost);
    const downloads = captureDownloads(vi);

    fixture.detectChanges();
    fixture.componentInstance.imageQRCode().download('qrcodesdk');

    expect(downloads).toEqual([
      {
        href: expect.stringMatching(/^data:image\/png;base64,/),
        filename: 'qrcodesdk.png',
      },
    ]);
  });

  test.each([
    ['WebP', QRCodeWebPHost, 'webp', 'webp'],
    ['GIF', QRCodeGIFHost, 'gif', 'gif'],
    ['JPEG', QRCodeJPEGHost, 'jpeg', 'jpg'],
  ] as const)('renders and downloads %s image output', (_name, Host, type, extension) => {
    const fixture = TestBed.createComponent<QRCodeWebPHost | QRCodeGIFHost | QRCodeJPEGHost>(Host);
    const downloads = captureDownloads(vi);

    fixture.detectChanges();

    const image = getRenderedElement<HTMLImageElement>(fixture, 'img');
    expect(image.src.startsWith(`data:image/${type};base64,`)).toBe(true);
    expect(image.width).toBe(46);
    expect(image.alt).toBe('QR alt');

    fixture.componentInstance.imageQRCode().download('qrcodesdk');
    expect(downloads).toEqual([
      {
        href: expect.stringMatching(new RegExp(`^data:image/${type};base64,`)),
        filename: `qrcodesdk.${extension}`,
      },
    ]);
  });

  test('passes matrix options and JPEG options to their renderers', () => {
    const fixture = TestBed.createComponent(QRCodeJPEGOptionsHost);

    fixture.detectChanges();

    const low = getRenderedElement<HTMLImageElement>(fixture, '#low img');
    const high = getRenderedElement<HTMLImageElement>(fixture, '#high img');
    expect(low.width).toBe(54);
    expect(high.width).toBe(54);
    expect(low.src).not.toBe(high.src);
  });

  test('downloads SVG QR code output as SVG', async () => {
    const fixture = TestBed.createComponent(QRCodeSVGHost);
    const downloads = captureDownloads(vi);
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:qrcode-svg');
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});

    fixture.detectChanges();
    // The SVG download revokes its object URL after a delay.
    vi.useFakeTimers({toFake: ['setTimeout']});
    fixture.componentInstance.svgQRCode().download('qrcodesdk');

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

  test('skips SVG downloads outside the browser', () => {
    TestBed.configureTestingModule({providers: [{provide: PLATFORM_ID, useValue: 'server'}]});
    const fixture = TestBed.createComponent(QRCodeSVGHost);
    const createObjectURL = vi.spyOn(URL, 'createObjectURL');

    fixture.detectChanges();

    expect(() => fixture.componentInstance.svgQRCode().download('qrcodesdk')).not.toThrow();
    expect(createObjectURL).not.toHaveBeenCalled();
  });

  test('renders canvas QR code output', () => {
    const fixture = TestBed.createComponent(QRCodeCanvasHost);

    fixture.detectChanges();

    const canvas = getRenderedElement<HTMLCanvasElement>(fixture, 'canvas');

    expect(canvas.width).toBe(46);
    expect(canvas.height).toBe(46);
  });

  test('renders decorative defaults and labeled Canvas output', async () => {
    const svgFixture = TestBed.createComponent(QRCodeSVGHost);
    const canvasFixture = TestBed.createComponent(QRCodeCanvasHost);

    canvasFixture.componentRef.setInput('options', {
      accessibility: {title: 'Scan this code'},
    });
    await Promise.all([svgFixture.whenStable(), canvasFixture.whenStable()]);

    expect(getRenderedElement<SVGSVGElement>(svgFixture, 'svg').getAttribute('aria-hidden')).toBe(
      'true',
    );
    const canvas = getRenderedElement<HTMLCanvasElement>(canvasFixture, 'canvas');
    expect(canvas.getAttribute('role')).toBe('img');
    expect(canvas.getAttribute('aria-label')).toBe('Scan this code');
  });

  test('passes styled options through SVG, image, and canvas components', () => {
    const styledOptions = {
      style: {
        moduleSize: 3,
        quietZone: 2,
        foreground: '#112233' as const,
        modules: diagonal({radius: 1}),
        finder: finder({ring: rounded({radius: 1}), center: circle(), color: '#445566'}),
      },
    };
    const svgFixture = TestBed.createComponent(QRCodeSVGHost);
    const imageFixture = TestBed.createComponent(QRCodePNGHost);
    const canvasFixture = TestBed.createComponent(QRCodeCanvasHost);

    svgFixture.componentRef.setInput('options', styledOptions);
    imageFixture.componentRef.setInput('options', styledOptions);
    canvasFixture.componentRef.setInput('options', styledOptions);
    svgFixture.detectChanges();
    imageFixture.detectChanges();
    canvasFixture.detectChanges();

    const svg = getRenderedElement<SVGSVGElement>(svgFixture, 'svg');

    expect(
      Array.from(svg.querySelectorAll('path')).map((path) => path.getAttribute('fill')),
    ).toEqual(['#ffffff', '#445566', '#112233']);
    expect(svg.getAttribute('width')).toBe('75');
    expect(svg.getAttribute('height')).toBe('75');

    const image = getRenderedElement<HTMLImageElement>(imageFixture, 'img');

    expect(image.src).toMatch(/^data:image\/png;base64,/);
    expect(image.width).toBe(75);
    expect(image.height).toBe(75);

    const canvas = getRenderedElement<HTMLCanvasElement>(canvasFixture, 'canvas');

    expect(canvas.width).toBe(75);
    expect(canvas.height).toBe(75);
  });

  test('passes prepared center images through SVG, image, and canvas components', async () => {
    const source = document.createElement('canvas');
    source.width = 4;
    source.height = 2;
    const svgFixture = TestBed.createComponent(QRCodeSVGHost);
    const imageFixture = TestBed.createComponent(QRCodePNGHost);
    const canvasFixture = TestBed.createComponent(QRCodeCanvasHost);

    svgFixture.componentRef.setInput('options', {
      style: {moduleSize: 2, quietZone: 1},
      centerImage: svgCenterImage('data:image/png;base64,cHJlcGFyZWQ=', {size: 0.2}),
    });
    imageFixture.componentRef.setInput('options', {
      style: {moduleSize: 2, quietZone: 1},
      centerImage: canvasCenterImage(source, {size: 0.2}),
    });
    canvasFixture.componentRef.setInput('options', {
      style: {moduleSize: 2, quietZone: 1},
      centerImage: canvasCenterImage(source, {size: 0.2}),
    });
    await Promise.all([
      svgFixture.whenStable(),
      imageFixture.whenStable(),
      canvasFixture.whenStable(),
    ]);

    const embeddedImage = getRenderedElement<SVGImageElement>(svgFixture, 'svg image');
    const firstImage = getRenderedElement<HTMLImageElement>(imageFixture, 'img');
    const firstCanvas = getRenderedElement<HTMLCanvasElement>(canvasFixture, 'canvas');

    expect(embeddedImage.getAttribute('href')).toBe('data:image/png;base64,cHJlcGFyZWQ=');
    expect(svgFixture.nativeElement.querySelector('svg mask')).toBeNull();

    imageFixture.componentRef.setInput('options', {
      style: {moduleSize: 2, quietZone: 1},
      centerImage: canvasCenterImage(source, {size: 0.3}),
    });
    canvasFixture.componentRef.setInput('options', {
      style: {moduleSize: 2, quietZone: 1},
      centerImage: canvasCenterImage(source, {size: 0.3}),
    });
    await Promise.all([imageFixture.whenStable(), canvasFixture.whenStable()]);

    expect(getRenderedElement<HTMLImageElement>(imageFixture, 'img')).not.toBe(firstImage);
    expect(getRenderedElement<HTMLCanvasElement>(canvasFixture, 'canvas')).not.toBe(firstCanvas);
  });

  test('downloads prepared SVG and PNG center images', async () => {
    const source = document.createElement('canvas');
    source.width = 2;
    source.height = 1;
    const svgFixture = TestBed.createComponent(QRCodeSVGHost);
    const imageFixture = TestBed.createComponent(QRCodePNGHost);
    const downloads = captureDownloads(vi);
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:qrcode-center-image-svg');
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});

    svgFixture.componentRef.setInput('options', {
      style: {moduleSize: 2, quietZone: 1},
      centerImage: svgCenterImage('data:image/png;base64,cHJlcGFyZWQ='),
    });
    imageFixture.componentRef.setInput('options', {
      style: {moduleSize: 2, quietZone: 1},
      centerImage: canvasCenterImage(source),
    });
    await Promise.all([svgFixture.whenStable(), imageFixture.whenStable()]);

    // The SVG download revokes its object URL after a delay.
    vi.useFakeTimers({toFake: ['setTimeout']});
    svgFixture.componentInstance.svgQRCode().download('center-image');
    imageFixture.componentInstance.imageQRCode().download('center-image');

    expect(downloads).toEqual([
      {href: 'blob:qrcode-center-image-svg', filename: 'center-image.svg'},
      {href: 'data:image/png;base64,qrcode', filename: 'center-image.png'},
    ]);

    vi.runOnlyPendingTimers();
    vi.useRealTimers();
  });

  test('replaces existing rendered image when inputs change', () => {
    const fixture = TestBed.createComponent(QRCodePNGHost);

    fixture.detectChanges();

    const wrapper = getRenderedElement<HTMLElement>(fixture, 'qrcode-png');
    const firstImage = getRenderedElement<HTMLImageElement>(fixture, 'img');

    fixture.componentRef.setInput('options', {style: {moduleSize: 3, quietZone: 1}});
    fixture.detectChanges();

    const secondImage = getRenderedElement<HTMLImageElement>(fixture, 'img');

    expect(wrapper.children).toHaveLength(1);
    expect(secondImage).not.toBe(firstImage);
    expect(secondImage.width).toBe(69);
    expect(secondImage.height).toBe(69);
  });

  test('replaces existing rendered canvas when inputs change', () => {
    const fixture = TestBed.createComponent(QRCodeCanvasHost);

    fixture.detectChanges();

    const wrapper = getRenderedElement<HTMLElement>(fixture, 'qrcode-canvas');
    const firstCanvas = getRenderedElement<HTMLCanvasElement>(fixture, 'canvas');

    fixture.componentRef.setInput('payload', 'WORLD');
    fixture.detectChanges();

    const secondCanvas = getRenderedElement<HTMLCanvasElement>(fixture, 'canvas');

    expect(wrapper.children).toHaveLength(1);
    expect(secondCanvas).not.toBe(firstCanvas);
    expect(secondCanvas.width).toBe(46);
    expect(secondCanvas.height).toBe(46);
  });

  test('keeps rendered output for new but equal options', () => {
    const image = TestBed.createComponent(QRCodePNGHost);
    const canvas = TestBed.createComponent(QRCodeCanvasHost);
    const svg = TestBed.createComponent(QRCodeSVGHost);
    for (const fixture of [image, canvas, svg]) fixture.detectChanges();
    const firstImage = getRenderedElement<HTMLImageElement>(image, 'img');
    const firstCanvas = getRenderedElement<HTMLCanvasElement>(canvas, 'canvas');
    const firstSVG = getRenderedElement<SVGSVGElement>(svg, 'svg');

    image.componentRef.setInput('options', {...imageOptions, style: {...imageOptions.style}});
    canvas.componentRef.setInput('options', {style: {moduleSize: 2, quietZone: 1}});
    svg.componentRef.setInput('options', {style: {moduleSize: 2, quietZone: 1}});
    for (const fixture of [image, canvas, svg]) fixture.detectChanges();

    expect(getRenderedElement(image, 'img')).toBe(firstImage);
    expect(getRenderedElement(canvas, 'canvas')).toBe(firstCanvas);
    expect(getRenderedElement(svg, 'svg')).toBe(firstSVG);
  });

  test('removes the previous output when rendering fails', () => {
    const fixtures = [QRCodePNGHost, QRCodeCanvasHost, QRCodeSVGHost].map((host) =>
      TestBed.createComponent<QRCodePNGHost | QRCodeCanvasHost | QRCodeSVGHost>(host),
    );

    for (const fixture of fixtures) {
      fixture.detectChanges();
      expect(fixture.nativeElement.querySelector('img, canvas, svg')).not.toBeNull();

      fixture.componentRef.setInput('payload', 'a'.repeat(3000));
      expect(() => fixture.detectChanges()).toThrow(
        expect.objectContaining({code: 'PAYLOAD_TOO_LARGE'}),
      );
      expect(fixture.nativeElement.querySelector('img, canvas, svg')).toBeNull();
    }
  });

  // The animation renderer queues removals, so removed elements stay in the DOM until it flushes.
  describe.each([
    ['animations', provideAnimations],
    ['noop animations', provideNoopAnimations],
  ] as const)('with %s', (_name, provideAnimationRenderer) => {
    test.each([
      ['image', QRCodePNGHost, 'qrcode-png', 'img'],
      ['canvas', QRCodeCanvasHost, 'qrcode-canvas', 'canvas'],
    ] as const)('replaces the %s when inputs change', (_output, Host, hostSelector, selector) => {
      TestBed.configureTestingModule({providers: [provideAnimationRenderer()]});
      const fixture = TestBed.createComponent<QRCodePNGHost | QRCodeCanvasHost>(Host);
      const getOutput = () =>
        getRenderedElement<HTMLImageElement | HTMLCanvasElement>(fixture, selector);

      fixture.detectChanges();
      const wrapper = getRenderedElement<HTMLElement>(fixture, hostSelector);
      failOnEndlessChildLoop(wrapper);
      const initial = getOutput();

      fixture.componentRef.setInput('payload', 'WORLD');
      fixture.detectChanges();
      const afterPayload = getOutput();
      expect(wrapper.childNodes).toHaveLength(1);
      expect(afterPayload).not.toBe(initial);
      expect(afterPayload.width).toBe(46);

      fixture.componentRef.setInput('options', {style: {moduleSize: 3, quietZone: 1}});
      fixture.detectChanges();
      const afterOptions = getOutput();
      expect(wrapper.childNodes).toHaveLength(1);
      expect(afterOptions).not.toBe(afterPayload);
      expect(afterOptions.width).toBe(69);

      fixture.componentRef.setInput('payload', 'a'.repeat(3000));
      expect(() => fixture.detectChanges()).toThrow(
        expect.objectContaining({code: 'PAYLOAD_TOO_LARGE'}),
      );
      expect(wrapper.childNodes).toHaveLength(0);

      fixture.componentRef.setInput('payload', 'HELLO');
      fixture.detectChanges();
      expect(wrapper.childNodes).toHaveLength(1);
      expect(getOutput().width).toBe(69);
    });
  });
});
