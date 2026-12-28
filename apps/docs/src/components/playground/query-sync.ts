import {
  ERROR_CORRECTION_LEVELS,
  MICRO_VERSIONS,
  QR_CODE_MODES,
  RMQR_HEIGHTS,
  RMQR_VERSIONS,
  isOneOf,
  isQRCodeMask,
  isQRCodeMicroMask,
  isQRCodeVersion,
} from '../../utils/qrcode-values.ts';
import {cliPlaygroundOptions, setCliOptions} from './cli-playground.ts';
import {readCliOptionsFromSearchParams, writeCliOptionsToSearchParams} from './cli-query.ts';
import {playgroundKanjiPending, playgroundKanjiSettled} from './playground-kanji.ts';
import {
  PLAYGROUND_SECTIONS,
  PLAYGROUND_VIEWS,
  type PlaygroundOptions,
  type PlaygroundOutput,
  type PlaygroundPackage,
  type PlaygroundSection,
  type PlaygroundView,
  defaultPlaygroundOptions,
  playgroundOpenSections,
  playgroundOptions,
  playgroundSize,
  playgroundView,
  setQrOptions,
} from './playground-options.ts';
import {PLAYGROUND_SHAPES} from './playground-style.ts';
import {
  color,
  flag,
  integer,
  oneOf,
  optionalText,
  queryFields,
  readQuery,
  text,
  writeQuery,
} from './query-codec.ts';

const OPEN_SECTIONS_KEY = 'open';
const VIEW_KEY = 'view';
const DEFAULT_VIEW: PlaygroundView = 'preview';

const PLAYGROUND_PACKAGES = [
  'angular',
  'react',
  'solid',
  'svelte',
  'vue',
  'cli',
] as const satisfies readonly PlaygroundPackage[];

const PLAYGROUND_OUTPUTS = [
  'svg',
  'png',
  'webp',
  'gif',
  'jpeg',
  'canvas',
] as const satisfies readonly PlaygroundOutput[];
/** Parameters of removed styling options. They are ignored on read and dropped on write. */
const REMOVED_QUERY_KEYS = [
  'modules-color',
  'finder-outer-shape',
  'finder-outer-color',
  'finder-center-color',
] as const;

const field = queryFields<PlaygroundOptions>();
const shape = oneOf(PLAYGROUND_SHAPES);

const QUERY_FIELDS = [
  field('payload', 'payload', text),
  field('package', 'packageName', oneOf(PLAYGROUND_PACKAGES)),
  // `image` was the PNG output before WebP and GIF were added.
  field('output', 'output', oneOf(PLAYGROUND_OUTPUTS, {image: 'png'})),
  field('version', 'version', integer(isQRCodeVersion)),
  field('mode', 'mode', oneOf(QR_CODE_MODES)),
  field('level', 'errorCorrectionLevel', oneOf(ERROR_CORRECTION_LEVELS)),
  field('mask', 'mask', integer(isQRCodeMask)),
  field('micro', 'micro', flag),
  field('micro-version', 'microVersion', oneOf(MICRO_VERSIONS)),
  field('micro-mask', 'microMask', integer(isQRCodeMicroMask)),
  field('micro-fallback', 'microFallback', flag),
  field('rmqr', 'rmqr', flag),
  field('rmqr-version', 'rmqrVersion', oneOf([...RMQR_HEIGHTS, ...RMQR_VERSIONS])),
  field('optimize-segments', 'optimizeSegments', flag),
  field('kanji', 'kanji', flag),
  field('eci', 'eci', flag),
  field('module-size', 'moduleSize', integer(isPositiveInteger)),
  field('quiet-zone', 'quietZone', integer()),
  field('background', 'background', color),
  field('foreground', 'foreground', color),
  field('modules-shape', 'moduleShape', shape),
  field('finder-ring-shape', 'finderRingShape', shape),
  field('finder-center-shape', 'finderCenterShape', shape),
  field('finder-color', 'finderColor', color),
  field('alignment-ring-shape', 'alignmentRingShape', shape),
  field('alignment-center-shape', 'alignmentCenterShape', shape),
  field('alignment-color', 'alignmentColor', color),
  field('quality', 'quality', integer(isJPEGQuality)),
  field('alt', 'alt', optionalText),
  field('aria-label', 'ariaLabel', optionalText),
  field('title', 'title', optionalText),
];

export interface QrQuerySyncOptions {
  /**
   * Delay before store changes are reflected in the URL.
   */
  debounceMs?: number;

  /**
   * Remove values that equal `defaultPlaygroundOptions`.
   */
  omitDefaults?: boolean;
}

export interface WriteQrOptionsToUrlOptions {
  omitDefaults?: boolean;
}

let activeCleanup: (() => void) | undefined;

/**
 * Starts two-way synchronization between framework and CLI stores and the current URL.
 *
 * Initial URL values overwrite the store. Subsequent store changes update
 * the URL with `replaceState`. Browser Back and Forward navigation updates
 * the store through `popstate`.
 */
export function startQrQuerySync(options: QrQuerySyncOptions = {}): () => void {
  if (typeof window === 'undefined') {
    return () => {};
  }

  if (activeCleanup) {
    return activeCleanup;
  }

  const {debounceMs = 150, omitDefaults = true} = options;

  let applyingUrlState = true;
  let updateTimer: ReturnType<typeof setTimeout> | undefined;
  // Incremented to cancel a write that is still waiting for the Kanji table.
  let writeVersion = 0;
  const cancelWrite = (): void => {
    clearTimeout(updateTimer);
    writeVersion++;
  };

  applyUrlState();
  applyingUrlState = false;

  const scheduleWrite = () => {
    if (applyingUrlState) {
      return;
    }

    cancelWrite();

    updateTimer = setTimeout(() => {
      const write = () => writeQrOptionsToUrl(playgroundOptions.get(), {omitDefaults});
      if (!playgroundKanjiPending()) {
        write();
        return;
      }
      // A restored Kanji URL is applied once the table loads. Writing earlier would replace the
      // URL with the options it is about to restore over.
      const version = writeVersion;
      void playgroundKanjiSettled().then(() => {
        if (version === writeVersion) write();
      });
    }, debounceMs);
  };
  const unsubscribe = playgroundOptions.subscribe(scheduleWrite);
  const unsubscribeCli = cliPlaygroundOptions.subscribe(scheduleWrite);
  const unsubscribeSections = playgroundOpenSections.subscribe(scheduleWrite);
  const unsubscribeView = playgroundView.subscribe(scheduleWrite);

  const handlePopState = (): void => {
    cancelWrite();
    applyingUrlState = true;

    try {
      applyUrlState();
    } finally {
      applyingUrlState = false;
    }
  };

  window.addEventListener('popstate', handlePopState);

  activeCleanup = () => {
    cancelWrite();
    unsubscribe();
    unsubscribeCli();
    unsubscribeSections();
    unsubscribeView();
    window.removeEventListener('popstate', handlePopState);
    activeCleanup = undefined;
  };

  return activeCleanup;
}

/** Restores the framework and CLI options, open sections, and view from the current URL. */
function applyUrlState(): void {
  const params = new URLSearchParams(window.location.search);
  setQrOptions(readQrOptionsFromSearchParams(params));
  setCliOptions(readCliOptionsFromSearchParams(params));
  playgroundOpenSections.set(readOpenSectionsFromSearchParams(params));
  playgroundView.set(readViewFromSearchParams(params));
}

/**
 * Reads the current browser URL into a validated playground options.
 */
export function readQrOptionsFromUrl(
  fallback: PlaygroundOptions = defaultPlaygroundOptions,
): PlaygroundOptions {
  if (typeof window === 'undefined') {
    return {...fallback};
  }

  return readQrOptionsFromSearchParams(new URLSearchParams(window.location.search), fallback);
}

/**
 * Parses a URLSearchParams instance into a validated playground options.
 */
export function readQrOptionsFromSearchParams(
  params: URLSearchParams,
  fallback: PlaygroundOptions = defaultPlaygroundOptions,
): PlaygroundOptions {
  // Earlier links contain `quiet-zone=null` for an empty input. An invalid quiet zone stays unset, so
  // it means the default of the symbol in the link instead of the default of standard QR codes.
  const defaults = params.has('quiet-zone') ? {...fallback, quietZone: undefined} : fallback;
  return readQuery(QUERY_FIELDS, params, defaults);
}

/**
 * Writes a playground options to the current browser URL.
 *
 * Query parameters not owned by the playground are preserved.
 */
export function writeQrOptionsToUrl(
  currentOptions: PlaygroundOptions,
  options: WriteQrOptionsToUrlOptions = {},
): void {
  if (typeof window === 'undefined') {
    return;
  }

  const {omitDefaults = true} = options;

  const url = new URL(window.location.href);

  writeQrOptionsToSearchParams(
    url.searchParams,
    currentOptions,
    omitDefaults ? defaultPlaygroundOptions : undefined,
  );
  writeCliOptionsToSearchParams(url.searchParams, cliPlaygroundOptions.get(), omitDefaults);
  writeOpenSectionsToSearchParams(url.searchParams, playgroundOpenSections.get());
  writeViewToSearchParams(url.searchParams, playgroundView.get());

  if (url.href === window.location.href) {
    return;
  }

  window.history.replaceState(window.history.state, '', url);
}

/**
 * Writes the options into an existing URLSearchParams instance.
 *
 * Only playground-owned parameters are modified. Other parameters remain.
 */
export function writeQrOptionsToSearchParams(
  params: URLSearchParams,
  currentOptions: PlaygroundOptions,
  defaults?: PlaygroundOptions,
): URLSearchParams {
  // Reading a link without a quiet zone yields the default of standard QR codes, so the default of
  // another symbol is written explicitly.
  writeQuery(
    QUERY_FIELDS,
    params,
    {...currentOptions, ...playgroundSize(currentOptions)},
    defaults,
  );
  for (const key of REMOVED_QUERY_KEYS) {
    params.delete(key);
  }

  return params;
}

/**
 * Reads the open control sections from a comma-separated `open` parameter, ignoring unknown names.
 */
export function readOpenSectionsFromSearchParams(params: URLSearchParams): PlaygroundSection[] {
  const requested = new Set(params.get(OPEN_SECTIONS_KEY)?.split(',') ?? []);
  return PLAYGROUND_SECTIONS.filter((section) => requested.has(section));
}

/**
 * Writes the open control sections, removing the parameter when every section is closed.
 */
export function writeOpenSectionsToSearchParams(
  params: URLSearchParams,
  sections: readonly PlaygroundSection[],
): URLSearchParams {
  if (sections.length === 0) params.delete(OPEN_SECTIONS_KEY);
  else params.set(OPEN_SECTIONS_KEY, sections.join(','));

  return params;
}

/**
 * Reads the selected preview panel from the `view` parameter, falling back to the preview.
 */
export function readViewFromSearchParams(params: URLSearchParams): PlaygroundView {
  const view = params.get(VIEW_KEY);
  return isOneOf(PLAYGROUND_VIEWS, view) ? view : DEFAULT_VIEW;
}

/**
 * Writes the selected preview panel, removing the parameter for the default preview.
 */
export function writeViewToSearchParams(
  params: URLSearchParams,
  view: PlaygroundView,
): URLSearchParams {
  if (view === DEFAULT_VIEW) params.delete(VIEW_KEY);
  else params.set(VIEW_KEY, view);

  return params;
}

function isPositiveInteger(value: number): value is number {
  return value > 0;
}

function isJPEGQuality(value: number): value is number {
  return isPositiveInteger(value) && value <= 100;
}
