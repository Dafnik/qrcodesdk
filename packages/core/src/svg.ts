import {createStoredCenterImage, resolveStoredCenterImage} from './center-image-store';
import {createQRCodeCenterImagePlacement} from './drawing/center-image';
import {roundToMillionths, toQRCodePathData} from './drawing/path-data';
import {createQRCodeStyler} from './drawing/styler';
import type {QRCodeStylePart} from './drawing/types';
import type {QRCodeDrawing} from './drawing/types';
import {QRCodeError} from './error';
import type {
  QRCodeCenterImageLayout,
  QRCodeColor,
  QRCodeMatrix,
  QRCodeMatrixOptions,
  QRCodeRenderer,
  QRCodeVisualStyle,
} from './types';

export type {QRCodeCenterImageLayout} from './types';

export type QRCodeDataImageURL = `data:image/${string}`;
export type QRCodeSVGCenterImageLayout = QRCodeCenterImageLayout & {
  /** Image width divided by height. Defaults to a square box when omitted. */
  readonly aspectRatio?: number;
};
declare const svgCenterImageBrand: unique symbol;
/** A center image for SVG output, created with `svgCenterImage()`. */
export type QRCodeSVGCenterImage = {readonly [svgCenterImageBrand]: true};

const centerImages = new WeakMap<
  object,
  {
    readonly part: QRCodeStylePart;
    markup(drawing: QRCodeDrawing): string;
  }
>();
export type QRCodeSVGAccessibilityOptions = {
  readonly ariaLabel?: string;
  readonly title?: string;
};
export type QRCodeSVGRendererOptions = {
  readonly style?: QRCodeVisualStyle;
  readonly accessibility?: QRCodeSVGAccessibilityOptions;
  readonly centerImage?: QRCodeSVGCenterImage;
};
export type QRCodeSVGOptions = QRCodeSVGRendererOptions & {
  readonly matrix?: QRCodeMatrixOptions;
};

/** Prepares styling and accessibility options and returns a renderer that serializes a matrix as SVG. */
export function QRCodeSVGRenderer(options?: QRCodeSVGRendererOptions): QRCodeRenderer<string> {
  const {ariaLabel, title} = options?.accessibility ?? {};
  validateOptionalXMLText(ariaLabel, 'accessibility.ariaLabel');
  validateOptionalXMLText(title, 'accessibility.title');
  const centerImage = resolveStoredCenterImage(
    centerImages,
    options?.centerImage,
    'svgCenterImage',
  );
  const draw = createQRCodeStyler(options?.style, [centerImage?.part]);
  const accessibleName = ariaLabel?.trim();

  return (matrix: QRCodeMatrix) => {
    const drawing = draw(matrix);
    const {viewWidth, viewHeight, outputWidth, outputHeight} = drawing;
    let layers = '';
    let needsAntialiasing = false;
    for (const layer of drawing.layers) {
      needsAntialiasing ||= layer.tiles.length > 0 || layer.fractional;
      layers += `<path${fill(layer.color)} fill-rule="evenodd" d="${toQRCodePathData(layer)}"/>`;
    }
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${outputWidth}" height="${outputHeight}" viewBox="0 0 ${viewWidth} ${viewHeight}"${accessibleName || title?.trim() ? ' role="img"' : ' aria-hidden="true"'}${needsAntialiasing ? '' : ' shape-rendering="crispEdges"'}${accessibleName ? ` aria-label="${escapeXML(accessibleName, true)}"` : ''}>${title ? `<title>${escapeXML(title)}</title>` : ''}<path${fill(drawing.background)} d="M0 0h${viewWidth}v${viewHeight}H0z"/>${layers}${centerImage?.markup(drawing) ?? ''}</svg>`;
  };
}

/** Creates an SVG center image from an embedded `data:image` URL. */
export function svgCenterImage(
  source: QRCodeDataImageURL,
  layout?: QRCodeSVGCenterImageLayout,
): QRCodeSVGCenterImage {
  if (!isValidImageDataURL(source) || !isXMLString(source)) {
    throw new QRCodeError(
      'INVALID_IMAGE_SOURCE',
      'QR code SVG image source must be an embedded data:image URL',
      {details: {source}},
    );
  }
  const {part, place} = createQRCodeCenterImagePlacement(layout, layout?.aspectRatio);
  const href = escapeXML(source, true);
  return createStoredCenterImage(centerImages, {
    part,
    markup(drawing) {
      const {x, y, width, height} = place(drawing);
      return `<image href="${href}" x="${roundToMillionths(x)}" y="${roundToMillionths(y)}" width="${roundToMillionths(width)}" height="${roundToMillionths(height)}" preserveAspectRatio="xMidYMid meet"/>`;
    },
  }) as QRCodeSVGCenterImage;
}

/**
 * Requires a case-sensitive `data:` scheme, an `image/` media type before any parameters, and data
 * after the first comma.
 */
function isValidImageDataURL(value: QRCodeDataImageURL): boolean {
  return value.startsWith('data:') && /^data:image\/[a-z0-9.+-]+(?:;[^,]*)?,[^]/i.test(value);
}

function validateOptionalXMLText(value: string | undefined, field: string): void {
  if (value !== undefined && !isXMLString(value)) {
    throw new QRCodeError('INVALID_OPTIONS', `QR code ${field} must contain valid XML characters`, {
      details: {field, value},
    });
  }
}

function isXMLString(value: string): boolean {
  return /^[\t\n\r\u0020-\ud7ff\ue000-\ufffd\u{10000}-\u{10ffff}]*$/u.test(value);
}

function fill(color: QRCodeColor): string {
  return ` fill="${color.slice(0, 7)}"${
    color.length === 9
      ? ` fill-opacity="${roundToMillionths(Number.parseInt(color.slice(7), 16) / 255)}"`
      : ''
  }`;
}

const XML_ENTITIES: Readonly<Record<string, string>> = {
  '&': 'amp',
  '"': 'quot',
  '<': 'lt',
  '>': 'gt',
};

function escapeXML(value: string, attribute?: boolean): string {
  return value.replace(
    attribute ? /[&"<>]/g : /[&<>]/g,
    (character) => `&${XML_ENTITIES[character]};`,
  );
}
