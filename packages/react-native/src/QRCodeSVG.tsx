import {type ReactElement, useMemo} from 'react';
import {View} from 'react-native';
import Svg, {Image, Path} from 'react-native-svg';

import {
  type QRCodeColor,
  type QRCodeMatrix,
  type QRCodeMatrixOptions,
  type QRCodeVisualStyle,
  qrcode,
} from '@qrcodesdk/core';
import {
  ɵcreateQRCodeStyler as createQRCodeStyler,
  ɵresolveStoredCenterImage as resolveStoredCenterImage,
  ɵtoQRCodePathData as toQRCodePathData,
} from '@qrcodesdk/core/internal';

import {wrapperProps} from './accessibility';
import {type QRCodeSVGCenterImage, svgCenterImages} from './center-image';
import type {QRCodeAccessibilityOptions, QRCodeBaseProps} from './types';
import {useQRCodeOptions} from './use-qrcode-options';

export type QRCodeSVGOptions = {
  readonly matrix?: QRCodeMatrixOptions;
  readonly style?: QRCodeVisualStyle;
  readonly accessibility?: QRCodeAccessibilityOptions;
  readonly centerImage?: QRCodeSVGCenterImage;
};
export type QRCodeSVGProps = QRCodeBaseProps<QRCodeSVGOptions>;

/** Renders the QR code with react-native-svg. */
export function QRCodeSVG({payload, options, ...viewProps}: QRCodeSVGProps) {
  const [matrixOptions, rendererOptions] = useQRCodeOptions(options);
  const render = useMemo(() => createSVGRenderer(rendererOptions), [rendererOptions]);
  // The builder keeps its matrix, so renderer option changes do not re-encode the QR code.
  const builder = useMemo(() => qrcode(payload).options(matrixOptions), [payload, matrixOptions]);
  const svg = useMemo(() => builder.render(render), [builder, render]);

  return <View {...wrapperProps(rendererOptions?.accessibility?.ariaLabel, viewProps)}>{svg}</View>;
}

function createSVGRenderer(
  options: Omit<QRCodeSVGOptions, 'matrix'> | undefined,
): (matrix: QRCodeMatrix) => ReactElement {
  const centerImage = resolveStoredCenterImage(
    svgCenterImages,
    options?.centerImage,
    'svgCenterImage',
  );
  const draw = createQRCodeStyler(options?.style, [centerImage?.part]);

  return function renderSVG(matrix) {
    const drawing = draw(matrix);
    const {viewWidth, viewHeight, outputWidth, outputHeight} = drawing;
    const box = centerImage?.place(drawing);
    return (
      <Svg width={outputWidth} height={outputHeight} viewBox={`0 0 ${viewWidth} ${viewHeight}`}>
        <Path {...fill(drawing.background)} d={`M0 0h${viewWidth}v${viewHeight}H0z`} />
        {drawing.layers.map((layer, index) => (
          <Path key={index} {...fill(layer.color)} fillRule="evenodd" d={toQRCodePathData(layer)} />
        ))}
        {centerImage && box ? (
          <Image
            href={centerImage.source}
            x={box.x}
            y={box.y}
            width={box.width}
            height={box.height}
            preserveAspectRatio="xMidYMid meet"
          />
        ) : null}
      </Svg>
    );
  };
}

function fill(color: QRCodeColor): {fill: string; fillOpacity?: number} {
  return color.length === 9
    ? {fill: color.slice(0, 7), fillOpacity: Number.parseInt(color.slice(7), 16) / 255}
    : {fill: color};
}
