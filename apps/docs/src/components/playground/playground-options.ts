import {atom} from 'nanostores';

import type {QRCodePNGImageOptions} from '@qrcodesdk/browser';
import type {
  QRCodeDataImageURL,
  QRCodeStandardMatrixOptions,
  QRCodeVisualStyle,
} from '@qrcodesdk/core';

import {
  PLAYGROUND_LOGO_FILE_NAME,
  fetchPlaygroundLogo,
  readPlaygroundImageFile,
} from './playground-image-file.ts';
import {applyWithPlaygroundKanji, playgroundUsesKanji} from './playground-kanji.ts';
import {
  type PlaygroundMatrixInput,
  defaultSymbolQuietZone,
  generatedPlaygroundSymbol,
  withSupportedErrorCorrectionLevel,
} from './playground-matrix.ts';
import type {PlaygroundStyleState} from './playground-style.ts';

export type PlaygroundPackage = 'angular' | 'react' | 'solid' | 'svelte' | 'vue' | 'cli';
export type PlaygroundImageOutput = 'png' | 'webp' | 'gif' | 'jpeg';
export type PlaygroundOutput = 'svg' | PlaygroundImageOutput | 'canvas';
/** Options shared by the PNG, WebP, GIF, and JPEG components, plus the JPEG quality. */
export type PlaygroundImageOptions = QRCodePNGImageOptions & {readonly quality?: number};
/** The JPEG renderer's default quality, which generated code leaves out. */
export const DEFAULT_JPEG_QUALITY = 92;
export type PlaygroundView = 'preview' | 'code';
export const PLAYGROUND_VIEWS = ['preview', 'code'] as const satisfies readonly PlaygroundView[];
export type PlaygroundSection = 'image' | 'styling' | 'encoding' | 'accessibility';

export const PLAYGROUND_SECTIONS = [
  'image',
  'styling',
  'encoding',
  'accessibility',
] as const satisfies readonly PlaygroundSection[];

export interface PlaygroundOptions
  extends
    Omit<QRCodeStandardMatrixOptions, 'kanji'>,
    Omit<PlaygroundMatrixInput, 'mode' | 'errorCorrectionLevel' | 'version' | 'mask' | 'eci'>,
    PlaygroundStyleState {
  /** Passes the Kanji table so auto mode and optimized segments can use Kanji mode. */
  kanji?: boolean;
  payload: string;
  packageName: PlaygroundPackage;
  output: PlaygroundOutput;
  /** Unset while the input is empty, which means the default. See `playgroundSize()`. */
  moduleSize?: number;
  /** Unset while the input is empty, which means the default of the symbol. */
  quietZone?: number;
  foreground?: QRCodeVisualStyle['foreground'];
  background?: QRCodeVisualStyle['background'];
  alt?: string;
  ariaLabel?: string;
  title?: string;
  /** JPEG quality from 1 to 100. Only JPEG output uses it. */
  quality?: number;
}

export interface PlaygroundPreparedImage {
  dataUrl: QRCodeDataImageURL;
  element: HTMLImageElement;
  fileName: string;
  /** Unset while the input is empty, which means the default in `CENTER_IMAGE_DEFAULTS`. */
  size?: number;
  /** Unset while the input is empty, which means the default in `CENTER_IMAGE_DEFAULTS`. */
  padding?: number;
  clearBackground: boolean;
}

export type PlaygroundImageStatus =
  | {state: 'idle'}
  | {state: 'loading'; fileName: string}
  | {state: 'ready'}
  | {state: 'error'; message: string};

/** The playground's own default, which is larger than the core default. */
export const DEFAULT_MODULE_SIZE = 8;

export const defaultPlaygroundOptions: PlaygroundOptions = {
  payload: 'https://qrcodesdk.dev',
  packageName: 'react',
  output: 'svg',
  eci: false,
  optimizeSegments: false,
  kanji: false,
  micro: false,
  microFallback: false,
  rmqr: false,
  moduleSize: DEFAULT_MODULE_SIZE,
  quietZone: 4,
};

/** The module size and quiet zone in use, with the defaults that empty inputs show. */
export function playgroundSize(options: PlaygroundOptions): {
  moduleSize: number;
  quietZone: number;
} {
  return {
    moduleSize: options.moduleSize ?? DEFAULT_MODULE_SIZE,
    quietZone: options.quietZone ?? defaultSymbolQuietZone(generatedPlaygroundSymbol(options)),
  };
}

export const playgroundOptions = atom<PlaygroundOptions>(defaultPlaygroundOptions);
export const playgroundPreparedImage = atom<PlaygroundPreparedImage | undefined>(undefined);
export const playgroundImageStatus = atom<PlaygroundImageStatus>({state: 'idle'});
/** Selected preview panel. Kept apart from the options so resetting values keeps the view. */
export const playgroundView = atom<PlaygroundView>('preview');
/** Open control sections. Kept apart from the options so resetting values keeps the layout. */
export const playgroundOpenSections = atom<readonly PlaygroundSection[]>([]);

/** Center image layout of a newly prepared image, which are also the core defaults. */
export const CENTER_IMAGE_DEFAULTS = {size: 0.3, padding: 1, clearBackground: true} as const;

let imagePreparationVersion = 0;

export {playgroundUsesKanji} from './playground-kanji.ts';

export function updateQrOptions(patch: Partial<PlaygroundOptions>): void {
  applyWithPlaygroundKanji(playgroundUsesKanji({...playgroundOptions.get(), ...patch}), () =>
    playgroundOptions.set(
      withSupportedErrorCorrectionLevel({...playgroundOptions.get(), ...patch}),
    ),
  );
}

/** Replaces the playground options, after loading the Kanji table if they need it. */
export function setQrOptions(options: PlaygroundOptions): void {
  applyWithPlaygroundKanji(playgroundUsesKanji(options), () =>
    playgroundOptions.set(withSupportedErrorCorrectionLevel(options)),
  );
}

export function setPlaygroundSectionOpen(section: PlaygroundSection, open: boolean): void {
  const current = playgroundOpenSections.get();
  if (current.includes(section) === open) return;

  playgroundOpenSections.set(
    PLAYGROUND_SECTIONS.filter((candidate) =>
      candidate === section ? open : current.includes(candidate),
    ),
  );
}

export function resetQrOptions(): void {
  setQrOptions({...defaultPlaygroundOptions});
  clearPlaygroundImage();
}

export async function preparePlaygroundImage(file: File): Promise<void> {
  const preparationVersion = ++imagePreparationVersion;
  playgroundImageStatus.set({state: 'loading', fileName: file.name});

  await preparePlaygroundImageFile(file, preparationVersion);
}

export async function preparePlaygroundLogo(fetchImage: typeof fetch = fetch): Promise<void> {
  const preparationVersion = ++imagePreparationVersion;
  playgroundImageStatus.set({state: 'loading', fileName: PLAYGROUND_LOGO_FILE_NAME});

  try {
    const file = await fetchPlaygroundLogo(fetchImage);
    if (preparationVersion !== imagePreparationVersion) return;

    await preparePlaygroundImageFile(file, preparationVersion);
  } catch (error) {
    setPlaygroundImageError(preparationVersion, error);
  }
}

async function preparePlaygroundImageFile(file: File, preparationVersion: number): Promise<void> {
  try {
    const {dataUrl, element} = await readPlaygroundImageFile(file);
    if (preparationVersion !== imagePreparationVersion) return;

    playgroundPreparedImage.set({dataUrl, element, fileName: file.name, ...CENTER_IMAGE_DEFAULTS});
    playgroundImageStatus.set({state: 'ready'});
    // The store lowers this to the highest level of symbols without level H.
    updateQrOptions({errorCorrectionLevel: 'H'});
  } catch (error) {
    setPlaygroundImageError(preparationVersion, error);
  }
}

function setPlaygroundImageError(preparationVersion: number, error: unknown): void {
  if (preparationVersion !== imagePreparationVersion) return;

  playgroundPreparedImage.set(undefined);
  playgroundImageStatus.set({
    state: 'error',
    message: error instanceof Error ? error.message : 'The selected image could not be prepared.',
  });
}

export function updatePlaygroundImage(
  patch: Partial<Pick<PlaygroundPreparedImage, 'size' | 'padding' | 'clearBackground'>>,
): void {
  const current = playgroundPreparedImage.get();
  if (!current) return;

  playgroundPreparedImage.set({...current, ...patch});
}

/**
 * Applies the size input, where `null` is an empty or incomplete number and restores the default.
 * Zero is ignored, because it starts decimals such as `0.5`.
 */
export function setPlaygroundImageSize(value: number | null): void {
  if (value === 0) return;

  updatePlaygroundImage({
    size: value === null ? undefined : Math.min(1, Math.max(0.01, value)),
  });
}

/** Applies the padding input, where `null` is an empty or incomplete number. */
export function setPlaygroundImagePadding(value: number | null): void {
  updatePlaygroundImage({padding: value === null ? undefined : Math.max(0, value)});
}

export function clearPlaygroundImage(): void {
  imagePreparationVersion++;
  playgroundPreparedImage.set(undefined);
  playgroundImageStatus.set({state: 'idle'});
}

export function isPlaygroundImageOutput(output: PlaygroundOutput): output is PlaygroundImageOutput {
  return output === 'png' || output === 'webp' || output === 'gif' || output === 'jpeg';
}
