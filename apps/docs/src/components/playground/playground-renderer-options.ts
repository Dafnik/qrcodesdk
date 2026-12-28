import type {QRCodeCanvasOptions, QRCodeSVGOptions} from '@qrcodesdk/angular';
import {canvasCenterImage} from '@qrcodesdk/browser';
import {type QRCodeCenterImageLayout, svgCenterImage} from '@qrcodesdk/core';

import {playgroundMatrixOptions} from './playground-matrix.ts';
import {
  type PlaygroundImageOptions,
  type PlaygroundOptions,
  type PlaygroundPreparedImage,
  playgroundPreparedImage,
  playgroundSize,
} from './playground-options.ts';
import {createPlaygroundStyle} from './playground-style.ts';

export function playgroundCenterImageLayout(
  preparedImage: PlaygroundPreparedImage,
): QRCodeCenterImageLayout {
  return {
    size: preparedImage.size,
    padding: preparedImage.padding,
    clearBackground: preparedImage.clearBackground,
  };
}

export function createPlaygroundSVGOptions(
  options: PlaygroundOptions,
  preparedImage = playgroundPreparedImage.get(),
): QRCodeSVGOptions {
  return withCenterImage(
    visualOptions(options),
    preparedImage &&
      svgCenterImage(preparedImage.dataUrl, playgroundCenterImageLayout(preparedImage)),
  );
}

/** Options of the PNG, WebP, GIF, and JPEG renderers. */
export function createPlaygroundImageOptions(
  options: PlaygroundOptions,
  preparedImage = playgroundPreparedImage.get(),
): PlaygroundImageOptions {
  const {output, quality} = options;
  return withCenterImage(
    {
      ...baseOptions(options),
      ...(output === 'jpeg' && quality !== undefined ? {quality} : {}),
      accessibility: {alt: options.alt, ariaLabel: options.ariaLabel, title: options.title},
    },
    preparedImage && createCanvasCenterImage(preparedImage),
  );
}

export function createPlaygroundCanvasOptions(
  options: PlaygroundOptions,
  preparedImage = playgroundPreparedImage.get(),
): QRCodeCanvasOptions {
  return withCenterImage(
    visualOptions(options),
    preparedImage && createCanvasCenterImage(preparedImage),
  );
}

function createCanvasCenterImage(preparedImage: PlaygroundPreparedImage) {
  return canvasCenterImage(preparedImage.element, playgroundCenterImageLayout(preparedImage));
}

function withCenterImage<T extends object, C>(
  rendererOptions: T,
  centerImage: C | undefined,
): T & {centerImage?: C} {
  return centerImage ? {...rendererOptions, centerImage} : rendererOptions;
}

function baseOptions(options: PlaygroundOptions) {
  return {
    matrix: playgroundMatrixOptions(options),
    style: {
      ...playgroundSize(options),
      foreground: options.foreground,
      background: options.background,
      ...createPlaygroundStyle(options),
    },
  };
}

function visualOptions(options: PlaygroundOptions) {
  return {
    ...baseOptions(options),
    accessibility: {ariaLabel: options.ariaLabel, title: options.title},
  };
}
