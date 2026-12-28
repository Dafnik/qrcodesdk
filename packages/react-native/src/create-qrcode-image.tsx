import {
  type ForwardRefExoticComponent,
  type RefAttributes,
  forwardRef,
  useImperativeHandle,
  useMemo,
} from 'react';
import {Image, View} from 'react-native';

import {
  type QRCodeMatrix,
  type QRCodeMatrixOptions,
  type QRCodeVisualStyle,
  qrcode,
} from '@qrcodesdk/core';
import {ɵresolveStoredCenterImage as resolveStoredCenterImage} from '@qrcodesdk/core/internal';
import {
  type ɵRGBAImage as RGBAImage,
  ɵcreateRGBARenderer as createRGBARenderer,
} from '@qrcodesdk/core/internal/raster';

import {wrapperProps} from './accessibility';
import {encodeBase64} from './base64';
import {type QRCodeRasterCenterImage, rasterCenterImages} from './center-image';
import type {QRCodeAccessibilityOptions, QRCodeImageHandle, QRCodeImageProps} from './types';
import {useQRCodeOptions} from './use-qrcode-options';

/** Options shared by the PNG, WebP, GIF, and JPEG components. */
export type QRCodeImageOptions = {
  readonly matrix?: QRCodeMatrixOptions;
  readonly style?: QRCodeVisualStyle;
  readonly accessibility?: QRCodeAccessibilityOptions;
  readonly centerImage?: QRCodeRasterCenterImage;
};

type EncodedImage = {readonly uri: string; readonly width: number; readonly height: number};

/**
 * Creates an image component for one image format. The component draws the pixels in JavaScript,
 * encodes them, and shows them as a base64 `data:` URL.
 */
export function createQRCodeImageComponent<TOptions extends QRCodeImageOptions>(
  displayName: string,
  mimeType: string,
  createEncoder: (
    options: Omit<TOptions, 'matrix'> | undefined,
  ) => (image: RGBAImage) => Uint8Array,
): ForwardRefExoticComponent<QRCodeImageProps<TOptions> & RefAttributes<QRCodeImageHandle>> {
  const component = forwardRef<QRCodeImageHandle, QRCodeImageProps<TOptions>>(function QRCodeImage(
    {payload, options, onLoad, onError, ...viewProps},
    ref,
  ) {
    const [matrixOptions, rendererOptions] = useQRCodeOptions(options);
    const render = useMemo(() => {
      const draw = createRGBARenderer(
        rendererOptions?.style,
        resolveStoredCenterImage(
          rasterCenterImages,
          rendererOptions?.centerImage,
          'rasterCenterImage',
        ),
      );
      const encode = createEncoder(rendererOptions);
      return (matrix: QRCodeMatrix): EncodedImage => {
        const image = draw(matrix);
        return {
          uri: `data:${mimeType};base64,${encodeBase64(encode(image))}`,
          width: image.width,
          height: image.height,
        };
      };
    }, [rendererOptions]);
    // The builder keeps its matrix, so renderer option changes do not re-encode the QR code.
    const builder = useMemo(() => qrcode(payload).options(matrixOptions), [payload, matrixOptions]);
    const image = useMemo(() => builder.render(render), [builder, render]);

    useImperativeHandle(ref, () => ({toDataURL: () => image.uri}), [image]);

    return (
      <View {...wrapperProps(rendererOptions?.accessibility?.ariaLabel, viewProps)}>
        <Image
          onLoad={onLoad}
          onError={onError}
          source={{uri: image.uri, width: image.width, height: image.height}}
          style={{width: image.width, height: image.height}}
        />
      </View>
    );
  });
  component.displayName = displayName;
  return component;
}
