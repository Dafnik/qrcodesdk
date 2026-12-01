import type {QRCodeDataImageURL} from '@qrcodesdk/core';

const PLAYGROUND_LOGO_PATH = '/logo-square.png';
export const PLAYGROUND_LOGO_FILE_NAME = 'QRCodeSDK logo.png';

/** Downloads the bundled QRCodeSDK logo as a file. */
export async function fetchPlaygroundLogo(fetchImage: typeof fetch): Promise<File> {
  const response = await fetchImage(PLAYGROUND_LOGO_PATH);
  if (!response.ok) {
    throw new Error('The QRCodeSDK logo could not be loaded.');
  }

  return new File([await response.blob()], PLAYGROUND_LOGO_FILE_NAME, {type: 'image/png'});
}

/**
 * Reads an image file into the embedded URL that SVG center images take and the decoded element
 * that canvas center images take.
 */
export async function readPlaygroundImageFile(
  file: File,
): Promise<{dataUrl: QRCodeDataImageURL; element: HTMLImageElement}> {
  const dataUrl = await readFileAsDataImageURL(file);
  return {dataUrl, element: await loadImage(dataUrl)};
}

function readFileAsDataImageURL(file: File): Promise<QRCodeDataImageURL> {
  if (!file.type.startsWith('image/')) {
    return Promise.reject(new Error('Choose an image file.'));
  }

  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.addEventListener(
      'load',
      () => {
        if (typeof reader.result === 'string' && reader.result.startsWith('data:image/')) {
          resolve(reader.result as QRCodeDataImageURL);
        } else {
          reject(new Error('The selected file did not produce an embedded image.'));
        }
      },
      {once: true},
    );
    reader.addEventListener('error', () => reject(new Error('The image file could not be read.')), {
      once: true,
    });
    reader.addEventListener('abort', () => reject(new Error('Image preparation was cancelled.')), {
      once: true,
    });
    reader.readAsDataURL(file);
  });
}

async function loadImage(dataUrl: QRCodeDataImageURL): Promise<HTMLImageElement> {
  const image = new Image();
  image.src = dataUrl;

  try {
    await image.decode();
  } catch {
    throw new Error('The selected image could not be decoded by this browser.');
  }

  if (image.naturalWidth <= 0 || image.naturalHeight <= 0) {
    throw new Error('The selected image has no usable dimensions.');
  }

  return image;
}
