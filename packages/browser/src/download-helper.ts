import type {QRCodeDownloadRendererOptions} from './types';

export function resolveDownloadOptions<T>(
  options: QRCodeDownloadRendererOptions<T>,
): Required<QRCodeDownloadRendererOptions<T>> {
  return {
    renderer: options.renderer,
    filename: options.filename?.trim() || 'qrcode',
  };
}

export function downloadQRCode(url: string, filename: string): void {
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
}

/** Appends the extension unless the filename already ends with it, or with `.jpeg` for `.jpg`. */
export function ensureExtension(filename: string, extension: string): string {
  const lowercase = filename.toLowerCase();
  return lowercase.endsWith(extension) || (extension === '.jpg' && lowercase.endsWith('.jpeg'))
    ? filename
    : `${filename}${extension}`;
}
