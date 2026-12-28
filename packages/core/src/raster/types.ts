/** 8-bit RGBA pixels in row-major order. */
export type RGBAImage = {
  readonly width: number;
  readonly height: number;
  readonly data: Uint8Array | Uint8ClampedArray;
  /** RGBA bytes of the background and module colors, which encoders with a palette keep exact. */
  readonly styleColors?: Uint8Array;
};

/**
 * Views the pixels as one 32-bit word each, to find runs of equal pixels quickly. The byte order of
 * the words depends on the platform, so they are only compared, and the channels are read from
 * `bytes`, which is a copy when the data is not 4-byte aligned.
 */
export function pixelWords({
  width,
  height,
  data,
}: RGBAImage): [bytes: RGBAImage['data'], words: Int32Array] {
  const bytes = data.byteOffset & 3 ? Uint8Array.from(data) : data;
  return [bytes, new Int32Array(bytes.buffer, bytes.byteOffset, width * height)];
}
