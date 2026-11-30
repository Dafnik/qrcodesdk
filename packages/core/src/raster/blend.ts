import type {QRCodeRGBA} from '../styling';
import type {RGBAImage} from './types';

/** Blends a color over one pixel, with `coverage` from 0 to 1 scaling the color's alpha. */
export function blendPixel(
  image: RGBAImage,
  pixelIndex: number,
  [red, green, blue, alpha]: QRCodeRGBA,
  coverage: number,
): void {
  const index = pixelIndex * 4;
  const sourceAlpha = (alpha / 255) * coverage;
  const destinationAlpha = image.data[index + 3]! / 255;
  const outputAlpha = sourceAlpha + destinationAlpha * (1 - sourceAlpha);
  if (outputAlpha === 0) {
    image.data.fill(0, index, index + 4);
    return;
  }
  const destinationWeight = destinationAlpha * (1 - sourceAlpha);
  image.data[index] = Math.round(
    (red * sourceAlpha + image.data[index]! * destinationWeight) / outputAlpha,
  );
  image.data[index + 1] = Math.round(
    (green * sourceAlpha + image.data[index + 1]! * destinationWeight) / outputAlpha,
  );
  image.data[index + 2] = Math.round(
    (blue * sourceAlpha + image.data[index + 2]! * destinationWeight) / outputAlpha,
  );
  image.data[index + 3] = Math.round(outputAlpha * 255);
}
