import sharp from 'sharp';

import {decodeQRCode} from '../../src/decoder/node';

export type SvgPath = {
  tag: string;
  attrs: Record<string, string>;
};

export function extractSvgAttrs(svg: string): Record<string, string> {
  const match = svg.match(/<svg\b([\s\S]*?)>/);
  if (!match) throw new Error('SVG root element was not found');
  return parseAttrs(match[1]);
}

export function extractPaths(svg: string): SvgPath[] {
  return Array.from(svg.matchAll(/<path\b([^>]*)\/>/g), ([tag, attrs]) => ({
    tag,
    attrs: parseAttrs(attrs),
  }));
}

// Scans the code as displayed on a white page, so transparent backgrounds stay light.
export async function decodeSvgQRCode(svg: string): Promise<string> {
  const {data, info} = await sharp(Buffer.from(svg))
    .flatten({background: '#ffffff'})
    .ensureAlpha()
    .raw()
    .toBuffer({resolveWithObject: true});
  const {text} = await decodeQRCode(new Uint8ClampedArray(data), info.width, info.height);
  return text;
}

export function parseAttrs(rawAttrs: string): Record<string, string> {
  return Object.fromEntries(
    Array.from(rawAttrs.matchAll(/([\w:-]+)="([^"]*)"/g), ([, key, value]) => [key, value]),
  );
}
