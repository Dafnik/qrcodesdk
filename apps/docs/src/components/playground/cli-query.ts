import {
  ERROR_CORRECTION_LEVELS,
  MICRO_VERSIONS,
  QR_CODE_MODES,
  RMQR_HEIGHTS,
  RMQR_VERSIONS,
  isQRCodeMask,
  isQRCodeMicroMask,
  isQRCodeVersion,
} from '../../utils/qrcode-values.ts';
import {
  CLI_ANSI_MODES,
  CLI_FORMATS,
  CLI_LAUNCHERS,
  CLI_LAYOUTS,
  type CliPlaygroundOptions,
  defaultCliOptions,
} from './cli-playground.ts';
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

/** CLI parameters share the framework codecs under a `cli-` prefix. */
const PREFIX = 'cli-';
const field = queryFields<CliPlaygroundOptions>();

const CLI_QUERY_FIELDS = [
  field('payload', 'payload', text),
  field('launcher', 'launcher', oneOf(CLI_LAUNCHERS)),
  field('format', 'format', oneOf(CLI_FORMATS)),
  field('output-path', 'outputPath', text),
  field(
    'module-size',
    'moduleSize',
    integer((value): value is number => value > 0),
  ),
  field('quiet-zone', 'quietZone', integer()),
  field('layout', 'layout', oneOf(CLI_LAYOUTS)),
  field('ansi', 'ansi', oneOf(CLI_ANSI_MODES)),
  field('foreground', 'foreground', color),
  field('background', 'background', color),
  field('aria-label', 'ariaLabel', optionalText),
  field('title', 'title', optionalText),
  field('mode', 'mode', oneOf(QR_CODE_MODES)),
  field('level', 'errorCorrectionLevel', oneOf(ERROR_CORRECTION_LEVELS)),
  field('version', 'version', integer(isQRCodeVersion)),
  field('mask', 'mask', integer(isQRCodeMask)),
  field('micro', 'micro', flag),
  field('micro-version', 'microVersion', oneOf(MICRO_VERSIONS)),
  field('micro-mask', 'microMask', integer(isQRCodeMicroMask)),
  field('rmqr', 'rmqr', flag),
  field('rmqr-version', 'rmqrVersion', oneOf([...RMQR_HEIGHTS, ...RMQR_VERSIONS])),
  field('eci', 'eci', flag),
  field('optimize-segments', 'optimizeSegments', flag),
  field('kanji', 'kanji', flag),
];

/**
 * Restores CLI settings from `cli-` parameters, falling back to defaults for invalid values and for
 * values with NUL characters, which commands cannot pass.
 */
export function readCliOptionsFromSearchParams(params: URLSearchParams): CliPlaygroundOptions {
  return readQuery(CLI_QUERY_FIELDS, params, defaultCliOptions, {
    prefix: PREFIX,
    accept: (raw) => !raw.includes('\0'),
  });
}

/** Updates only `cli-` parameters, preserving unrelated parameters and optionally omitting defaults. */
export function writeCliOptionsToSearchParams(
  params: URLSearchParams,
  options: CliPlaygroundOptions,
  omitDefaults = true,
): void {
  writeQuery(
    CLI_QUERY_FIELDS,
    params,
    options,
    omitDefaults ? defaultCliOptions : undefined,
    PREFIX,
  );
}
