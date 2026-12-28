import {writeFile as writeFileDefault} from 'node:fs/promises';
import process from 'node:process';
import {parseArgs, styleText} from 'node:util';

import type {
  QRCodeErrorCorrectionLevel,
  QRCodeMask,
  QRCodeMatrixOptions,
  QRCodeRenderer,
  QRCodeVersion,
  QRCodeVisualStyle,
} from '@qrcodesdk/core';
import type {QRCodeMicroMask} from '@qrcodesdk/core/micro';
import type {QRCodeRMQROptions} from '@qrcodesdk/core/rmqr';

declare const __QRCODESDK_CLI_VERSION__: string;

const outputFormats = ['text', 'svg', 'png', 'webp', 'gif', 'jpeg'] as const;
const fileOutputFormats = ['svg', 'png', 'webp', 'gif', 'jpeg'] as const;
const symbols = ['qr', 'micro', 'rmqr'] as const;
const modes = ['auto', 'numeric', 'alphanumeric', 'octet', 'kanji'] as const;
const errorCorrectionLevels = ['L', 'M', 'Q', 'H'] as const;
const layouts = ['compact', 'full'] as const;
const ansiModes = ['off', 'blocks', 'background'] as const;

type OutputFormat = (typeof outputFormats)[number];
type FileFormat = (typeof fileOutputFormats)[number];
type HexColor = `#${string}`;

type CliOptionSpec = {
  readonly short?: string;
  readonly help: string;
  /** Output formats that accept the option. Omitted when every format accepts it. */
  readonly formats?: readonly OutputFormat[];
} & (
  | {readonly type: 'string'; readonly arg: string}
  | {readonly type: 'boolean'; readonly negatedHelp?: string}
);

/**
 * Every `qrc` option. The table doubles as the `parseArgs` options config, which reads only `type`
 * and `short`, so parsed values are typed by it. It also generates the help text and the
 * format-applicability checks.
 */
const cliOptions = {
  payload: {
    type: 'string',
    arg: 'value',
    help: 'QR code payload, equivalent to positional [payload]',
  },
  format: {
    type: 'string',
    arg: 'format',
    help: 'Output format: text, svg, png, webp, gif, or jpeg. Inferred from the output path extension',
  },
  output: {
    type: 'string',
    short: 'o',
    arg: 'path',
    help: 'Required output path for SVG, PNG, WebP, GIF, and JPEG',
    formats: fileOutputFormats,
  },
  symbol: {type: 'string', arg: 'symbol', help: 'Symbol type: qr (default), micro, or rmqr'},
  mode: {
    type: 'string',
    arg: 'mode',
    help: 'QR code mode: auto, numeric, alphanumeric, octet, or kanji',
  },
  'error-correction': {
    type: 'string',
    arg: 'level',
    help: 'Error correction level: L, M, Q, or H',
  },
  version: {
    type: 'string',
    arg: 'version',
    help: 'Pin a version: QR 1-40, Micro M1-M4, or rMQR R7x43 / height R7',
  },
  mask: {
    type: 'string',
    arg: 'mask',
    help: 'Pin a mask: QR 0-7 or Micro 0-3; unsupported for rMQR',
  },
  'module-size': {type: 'string', arg: 'size', help: 'Module size as a positive integer'},
  'quiet-zone': {type: 'string', arg: 'size', help: 'Quiet zone as a non-negative integer'},
  layout: {
    type: 'string',
    arg: 'layout',
    help: 'Text layout: compact or full',
    formats: ['text'],
  },
  ansi: {
    type: 'string',
    arg: 'mode',
    help: 'ANSI mode: off, blocks, or background',
    formats: ['text'],
  },
  foreground: {type: 'string', arg: 'hex', help: 'Foreground color as #rrggbb or #rrggbbaa'},
  background: {type: 'string', arg: 'hex', help: 'Background color as #rrggbb or #rrggbbaa'},
  quality: {
    type: 'string',
    arg: 'quality',
    help: 'JPEG quality from 1 to 100. Defaults to 92',
    formats: ['jpeg'],
  },
  matte: {
    type: 'string',
    arg: 'hex',
    help: 'Opaque JPEG color for transparent pixels as #rrggbb. Defaults to #ffffff',
    formats: ['jpeg'],
  },
  'aria-label': {type: 'string', arg: 'text', help: 'SVG aria-label', formats: ['svg']},
  title: {type: 'string', arg: 'text', help: 'SVG title', formats: ['svg']},
  'optimize-segments': {
    type: 'boolean',
    help: 'Optimize mixed-mode segments in auto mode (standard QR only)',
    negatedHelp: 'Use single-mode detection in auto mode (default)',
  },
  kanji: {
    type: 'boolean',
    help: 'Encode Shift JIS characters in Kanji mode in auto mode',
    negatedHelp: 'Encode Japanese text as UTF-8 octets in auto mode (default)',
  },
  eci: {
    type: 'boolean',
    help: 'Emit UTF-8 ECI assignment 26 for octet segments (standard QR only)',
    negatedHelp: 'Do not emit UTF-8 ECI assignment 26',
  },
  help: {type: 'boolean', short: 'h', help: 'Show this help'},
} as const satisfies Record<string, CliOptionSpec>;

const cliOptionEntries: ReadonlyArray<readonly [string, CliOptionSpec]> =
  Object.entries(cliOptions);

/** -V has no long form because --version pins the QR code version. */
const printVersionFlag = '-V';

type CliOptionName = keyof typeof cliOptions;

type RawCliOptions = {
  readonly [Name in CliOptionName]?: (typeof cliOptions)[Name]['type'] extends 'string'
    ? string
    : boolean;
};

type FormatFlags = {
  readonly layout?: (typeof layouts)[number];
  readonly ansi?: (typeof ansiModes)[number];
  readonly quality?: number;
  readonly matte?: HexColor;
  readonly ariaLabel?: string;
  readonly title?: string;
};

type TextTarget = {
  readonly format: 'text';
  readonly layout: (typeof layouts)[number];
  readonly ansi: false | 'blocks' | 'background';
};

type FileFormatOptions = {
  readonly svg: {readonly ariaLabel?: string; readonly title?: string};
  readonly png: NoFormatOptions;
  readonly webp: NoFormatOptions;
  readonly gif: NoFormatOptions;
  readonly jpeg: {readonly quality?: number; readonly matte?: HexColor};
};
type NoFormatOptions = Readonly<Record<never, never>>;

type FileTarget = {
  [Format in FileFormat]: {
    readonly format: Format;
    readonly output: string;
  } & FileFormatOptions[Format];
}[FileFormat];

type ResolvedCliOptions = {
  readonly payload: string;
  readonly matrixOptions: QRCodeMatrixOptions;
  readonly style: QRCodeVisualStyle;
} & (TextTarget | FileTarget);

export type WritableTarget = {
  write(chunk: string | Uint8Array): unknown;
};

type PromptChoice = {
  readonly value: OutputFormat;
  readonly label: string;
};

type PromptAdapter = {
  text(options: {message: string; placeholder?: string}): Promise<string | symbol>;
  select(options: {message: string; options: PromptChoice[]}): Promise<OutputFormat | symbol>;
  isCancel(value: unknown): value is symbol;
  cancel(message: string): void;
};

export type CliRuntime = {
  readonly stdout?: WritableTarget;
  readonly stderr?: WritableTarget;
  readonly stdoutIsTTY?: boolean;
  readonly environment?: Readonly<Record<string, string | undefined>>;
  readonly interactive?: boolean;
  readonly writeFile?: (path: string, data: string | Uint8Array) => Promise<void>;
  readonly prompts?: PromptAdapter;
};

class CliError extends Error {}

const missingPayloadMessage = 'Missing QR payload. Pass [payload] or --payload.';
const emptyPayloadMessage = 'The QR payload is empty. Pass a non-empty [payload] or --payload.';

export async function runCli(argv: readonly string[], runtime: CliRuntime = {}): Promise<number> {
  const stdout = runtime.stdout ?? process.stdout;
  const stderr = runtime.stderr ?? process.stderr;
  try {
    const {values, positionals, printVersion} = parseCommandLine(argv);
    if (values.help) {
      stdout.write(helpText());
      return 0;
    }
    if (printVersion) {
      stdout.write(`${__QRCODESDK_CLI_VERSION__}\n`);
      return 0;
    }
    if (positionals.length > 1) throw new CliError('Expected at most one payload argument.');
    const options = await resolveCliOptions(positionals[0], values, runtime);
    await render(options, runtime, stdout, stderr);
    return 0;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    stderr.write(`${styleText('red', 'Error:')} ${message}\n`);
    return 1;
  }
}

function parseCommandLine(argv: readonly string[]): {
  values: RawCliOptions;
  positionals: string[];
  printVersion: boolean;
} {
  // parseArgs rejects separate string values that start with `-`. Join every separate string value
  // into the --option=value form so payloads such as `-hello` and numbers such as `-1` work.
  const args: string[] = [];
  let printVersion = false;
  for (let index = 0; index < argv.length; index++) {
    const token = argv[index]!;
    if (token === '--') {
      args.push(...argv.slice(index));
      break;
    }
    if (token === printVersionFlag) {
      printVersion = true;
      continue;
    }
    const option = cliOptionEntries.find(
      ([name, spec]) => token === `--${name}` || (spec.short && token === `-${spec.short}`),
    );
    if (option === undefined || option[1].type !== 'string') {
      args.push(token);
      continue;
    }
    const value = argv[++index];
    if (value === undefined) {
      throw new CliError(`option '--${option[0]} <${option[1].arg}>' argument missing`);
    }
    args.push(`--${option[0]}=${value}`);
  }

  const {values, positionals} = parseArgs({
    args,
    allowPositionals: true,
    allowNegative: true,
    options: cliOptions,
  });
  return {values, positionals, printVersion};
}

function helpText(): string {
  const rows = cliOptionEntries.flatMap(([name, spec]): Array<readonly [string, string]> => {
    const prefix = spec.short ? `-${spec.short}, ` : '    ';
    if (spec.type === 'string') return [[`${prefix}--${name} <${spec.arg}>`, spec.help]];
    return [
      [`${prefix}--${name}`, spec.help],
      ...(spec.negatedHelp ? [[`    --no-${name}`, spec.negatedHelp] as const] : []),
    ];
  });
  rows.push([printVersionFlag, 'Print the installed CLI package version']);
  return `Usage: qrc [payload] [options]\n\nGenerate QR, Micro QR, and rMQR codes as terminal text, SVG, PNG, WebP, GIF, or JPEG.\n\nOptions:\n${rows.map(([flag, description]) => `  ${flag.padEnd(30)} ${description}`).join('\n')}\n`;
}

async function resolveCliOptions(
  positionalPayload: string | undefined,
  rawOptions: RawCliOptions,
  runtime: CliRuntime,
): Promise<ResolvedCliOptions> {
  // Validate every flag before prompting for missing values.
  const flagPayload = payloadFromFlags(positionalPayload, rawOptions.payload);
  const matrixOptions = await resolveMatrixOptions(rawOptions);
  const style = resolveStyle(rawOptions);
  const formatFlags = resolveFormatFlags(rawOptions);
  const flagFormat = formatFromFlags(rawOptions);
  if (flagFormat !== undefined) checkFormatFlags(flagFormat, rawOptions, formatFlags);
  // An empty value was still passed explicitly, for example from an unset shell variable. Fail even
  // when interactive instead of asking for it.
  if (flagPayload === '') throw new CliError(emptyPayloadMessage);

  const ask = createPrompter(runtime);
  const payload =
    flagPayload ??
    nonEmpty(
      await ask(missingPayloadMessage, (prompt) =>
        prompt.text({message: 'QR payload', placeholder: 'https://qrcodesdk.dev'}),
      ),
      missingPayloadMessage,
    );
  const format = flagFormat ?? (await promptFormat(ask));
  if (flagFormat === undefined) checkFormatFlags(format, rawOptions, formatFlags);

  const common = {payload, matrixOptions, style};
  if (format === 'text') return {...common, ...textTarget(formatFlags, runtime)};

  const missingOutputMessage = `Missing --output for ${format} output.`;
  const output =
    rawOptions.output ??
    nonEmpty(
      await ask(missingOutputMessage, (prompt) =>
        prompt.text({
          message: `${format.toUpperCase()} output path`,
          placeholder: `qrcode.${format}`,
        }),
      ),
      missingOutputMessage,
    );
  return {...common, ...fileTarget(format, output, formatFlags)};
}

function payloadFromFlags(
  positionalPayload: string | undefined,
  optionPayload: string | undefined,
): string | undefined {
  if (
    positionalPayload !== undefined &&
    optionPayload !== undefined &&
    positionalPayload !== optionPayload
  ) {
    const emptySource =
      positionalPayload === '' ? '[payload]' : optionPayload === '' ? '--payload' : undefined;
    throw new CliError(
      `Pass QR payload either as [payload] or --payload, not both with different values.${
        emptySource === undefined ? '' : ` The ${emptySource} value is empty.`
      }`,
    );
  }
  return optionPayload ?? positionalPayload;
}

/** Returns `undefined` when the format must be prompted for. */
function formatFromFlags(rawOptions: RawCliOptions): OutputFormat | undefined {
  if (rawOptions.format !== undefined) {
    return requiredEnum(rawOptions.format, outputFormats, 'format');
  }
  if (rawOptions.output === undefined) return 'text';
  return inferFormatFromOutput(rawOptions.output);
}

async function promptFormat(ask: Prompter): Promise<FileFormat> {
  const format = await ask(
    'Unable to infer output format from --output. Pass --format text, svg, png, webp, gif, or jpeg.',
    (prompt) =>
      prompt.select({
        message: 'Output format',
        options: [
          {value: 'svg', label: 'SVG file'},
          {value: 'png', label: 'PNG file'},
          {value: 'webp', label: 'WebP file'},
          {value: 'gif', label: 'GIF file'},
          {value: 'jpeg', label: 'JPEG file'},
        ],
      }),
  );
  return requiredEnum(format, fileOutputFormats, 'format');
}

function checkFormatFlags(
  format: OutputFormat,
  rawOptions: RawCliOptions,
  formatFlags: FormatFlags,
): void {
  const values: Readonly<Record<string, string | boolean | undefined>> = rawOptions;
  for (const [name, {formats}] of cliOptionEntries) {
    if (formats && values[name] !== undefined && !formats.includes(format)) {
      throw new CliError(`--${name} is only supported with ${formatList(formats)} output.`);
    }
  }
  if (formatFlags.ansi === 'background' && formatFlags.layout !== undefined) {
    throw new CliError('--layout cannot be combined with --ansi background.');
  }
}

function formatList(formats: readonly string[]): string {
  if (formats.length < 2) return formats.join('');
  return `${formats.slice(0, -1).join(', ')}${formats.length > 2 ? ',' : ''} or ${formats.at(-1)}`;
}

type Prompter = <T>(
  missingMessage: string,
  question: (prompt: PromptAdapter) => Promise<T | symbol>,
) => Promise<T>;

function createPrompter(runtime: CliRuntime): Prompter {
  const interactive = runtime.interactive ?? Boolean(process.stdin.isTTY && process.stdout.isTTY);
  return async (missingMessage, question) => {
    if (!interactive) throw new CliError(missingMessage);
    const prompt = runtime.prompts ?? (await import('./prompts'));
    const value = await question(prompt);
    if (prompt.isCancel(value)) {
      prompt.cancel('Cancelled');
      throw new CliError('Cancelled.');
    }
    return value;
  };
}

function nonEmpty(value: string, message: string): string {
  if (value === '') throw new CliError(message);
  return value;
}

async function resolveMatrixOptions(rawOptions: RawCliOptions): Promise<QRCodeMatrixOptions> {
  const symbol = requiredEnum(rawOptions.symbol ?? 'qr', symbols, 'symbol');
  const mode = optionalEnum(rawOptions.mode, modes, 'mode');
  const errorCorrectionLevel = optionalErrorCorrectionLevel(rawOptions['error-correction']);
  const loadKanji = async () =>
    rawOptions.kanji || mode === 'kanji'
      ? (await import('@qrcodesdk/core/kanji')).kanji
      : undefined;

  if (symbol === 'qr') {
    const version = optionalIntegerInRange(rawOptions.version, 'version', qrVersions);
    const mask = optionalIntegerInRange(rawOptions.mask, 'mask', qrMasks);
    const segmenter =
      rawOptions['optimize-segments'] && (mode === undefined || mode === 'auto')
        ? (await import('@qrcodesdk/core/segmenter')).automaticSegmenter
        : undefined;
    return {
      mode,
      errorCorrectionLevel,
      kanji: await loadKanji(),
      segmenter,
      version,
      mask,
      eci: rawOptions.eci ?? false,
    };
  }

  if (rawOptions.eci) throw new CliError(`--eci is not supported with --symbol ${symbol}.`);
  if (rawOptions['optimize-segments']) {
    throw new CliError(`--optimize-segments is not supported with --symbol ${symbol}.`);
  }
  if (symbol === 'micro') {
    const version = optionalEnum(rawOptions.version, ['M1', 'M2', 'M3', 'M4'], 'version');
    const mask = optionalIntegerInRange(rawOptions.mask, 'mask', microMasks);
    const {microQR} = await import('@qrcodesdk/core/micro');
    return {
      mode,
      errorCorrectionLevel,
      kanji: await loadKanji(),
      symbol: microQR({version, mask}),
    };
  }
  if (rawOptions.mask !== undefined) {
    throw new CliError('--mask is not supported with --symbol rmqr.');
  }
  if (errorCorrectionLevel === 'L' || errorCorrectionLevel === 'Q') {
    throw new CliError('Invalid error-correction. Expected M or H for rMQR codes.');
  }
  const {rMQR} = await import('@qrcodesdk/core/rmqr');
  return {
    mode,
    errorCorrectionLevel,
    kanji: await loadKanji(),
    symbol: rMQR({
      // The factory validates exact versions and height selectors.
      version: rawOptions.version as QRCodeRMQROptions['version'],
    }),
  };
}

function resolveStyle(rawOptions: RawCliOptions): QRCodeVisualStyle {
  return {
    moduleSize: optionalPositiveInteger(rawOptions['module-size'], 'module-size') ?? 1,
    quietZone: optionalNonNegativeInteger(rawOptions['quiet-zone'], 'quiet-zone') ?? 2,
    foreground: optionalHexColor(rawOptions.foreground, 'foreground'),
    background: optionalHexColor(rawOptions.background, 'background'),
  };
}

function resolveFormatFlags(rawOptions: RawCliOptions): FormatFlags {
  return {
    layout: optionalEnum(rawOptions.layout, layouts, 'layout'),
    ansi: optionalEnum(rawOptions.ansi, ansiModes, 'ansi'),
    quality: optionalIntegerInRange(rawOptions.quality, 'quality', jpegQualities),
    matte: optionalOpaqueHexColor(rawOptions.matte, 'matte'),
    ariaLabel: rawOptions['aria-label'],
    title: rawOptions.title,
  };
}

function textTarget(formatFlags: FormatFlags, runtime: CliRuntime): TextTarget {
  const environment = runtime.environment ?? process.env;
  const stdoutIsTTY = runtime.stdoutIsTTY ?? process.stdout.isTTY === true;
  const defaultANSI = !('NO_COLOR' in environment) && stdoutIsTTY ? 'blocks' : false;
  const {ansi} = formatFlags;
  return {
    format: 'text',
    layout: formatFlags.layout ?? 'compact',
    ansi: ansi === undefined ? defaultANSI : ansi === 'off' ? false : ansi,
  };
}

function fileTarget(format: FileFormat, output: string, formatFlags: FormatFlags): FileTarget {
  switch (format) {
    case 'svg':
      return {format, output, ariaLabel: formatFlags.ariaLabel, title: formatFlags.title};
    case 'jpeg':
      return {format, output, quality: formatFlags.quality, matte: formatFlags.matte};
    default:
      return {format, output};
  }
}

async function render(
  options: ResolvedCliOptions,
  runtime: CliRuntime,
  stdout: WritableTarget,
  stderr: WritableTarget,
): Promise<void> {
  const {qrcode} = await import('@qrcodesdk/core/matrix');
  const builder = qrcode(options.payload).options(options.matrixOptions);
  if (options.format === 'text') {
    stdout.write(`${builder.render(await createTextRenderer(options, options.style))}\n`);
    return;
  }
  const renderer = await createFileRenderer(options.format, options, options.style);
  const writeFile = runtime.writeFile ?? writeFileDefault;
  await writeFile(options.output, builder.render(renderer));
  stderr.write(`${styleText('green', 'Wrote')} ${options.output}\n`);
}

async function createTextRenderer(
  target: TextTarget,
  style: QRCodeVisualStyle,
): Promise<QRCodeRenderer<string>> {
  const {QRCodeTextRenderer} = await import('@qrcodesdk/core/text');
  const textStyle = {moduleSize: style.moduleSize, quietZone: style.quietZone};
  const colors = {foreground: style.foreground, background: style.background};
  if (target.ansi === 'background') {
    return QRCodeTextRenderer({style: textStyle, ansi: {mode: 'background', ...colors}});
  }
  return QRCodeTextRenderer({
    style: textStyle,
    layout: target.layout,
    ansi: target.ansi === false ? false : {mode: 'blocks', ...colors},
  });
}

type FileRendererFactories = {
  readonly [Format in FileFormat]: (
    style: QRCodeVisualStyle,
    options: FileFormatOptions[Format],
  ) => Promise<QRCodeRenderer<string | Uint8Array>>;
};

/** File renderers load on demand: SVG needs only the core package, raster formats Node APIs. */
const fileRenderers: FileRendererFactories = {
  async svg(style, {ariaLabel, title}) {
    const {QRCodeSVGRenderer} = await import('@qrcodesdk/core/svg');
    return QRCodeSVGRenderer({style, accessibility: {ariaLabel, title}});
  },
  async png(style) {
    return (await import('@qrcodesdk/node')).QRCodePNGRenderer({style});
  },
  async webp(style) {
    return (await import('@qrcodesdk/node')).QRCodeWebPRenderer({style});
  },
  async gif(style) {
    return (await import('@qrcodesdk/node')).QRCodeGIFRenderer({style});
  },
  async jpeg(style, {quality, matte}) {
    const {QRCodeJPEGRenderer} = await import('@qrcodesdk/node');
    return QRCodeJPEGRenderer({style, quality, transparency: {matte}});
  },
};

function createFileRenderer<Format extends FileFormat>(
  format: Format,
  options: FileFormatOptions[Format],
  style: QRCodeVisualStyle,
): Promise<QRCodeRenderer<string | Uint8Array>> {
  return fileRenderers[format](style, options);
}

function inferFormatFromOutput(output: string): OutputFormat | undefined {
  const normalized = output.toLowerCase();
  if (normalized.endsWith('.svg')) return 'svg';
  if (normalized.endsWith('.png')) return 'png';
  if (normalized.endsWith('.webp')) return 'webp';
  if (normalized.endsWith('.gif')) return 'gif';
  if (normalized.endsWith('.jpg') || normalized.endsWith('.jpeg')) return 'jpeg';
  return undefined;
}

function optionalEnum<T extends string>(
  value: string | undefined,
  allowed: readonly T[],
  name: string,
): T | undefined {
  if (value === undefined) return undefined;
  return requiredEnum(value, allowed, name);
}

function requiredEnum<T extends string>(value: string, allowed: readonly T[], name: string): T {
  if (isOneOf(value, allowed)) return value;

  throw new CliError(`Invalid ${name}. Expected one of: ${allowed.join(', ')}.`);
}

function isOneOf<T extends string>(value: string, allowed: readonly T[]): value is T {
  return allowed.some((candidate) => candidate === value);
}

function optionalErrorCorrectionLevel(
  value: string | undefined,
): QRCodeErrorCorrectionLevel | undefined {
  if (value === undefined) return undefined;
  return requiredEnum(value.toUpperCase(), errorCorrectionLevels, 'error-correction');
}

function optionalPositiveInteger(value: string | undefined, name: string): number | undefined {
  const parsed = optionalInteger(value, name);
  if (parsed === undefined) return undefined;
  if (!Number.isSafeInteger(parsed) || parsed <= 0) {
    throw new CliError(`Invalid ${name}. Expected a positive integer.`);
  }
  return parsed;
}

function optionalNonNegativeInteger(value: string | undefined, name: string): number | undefined {
  const parsed = optionalInteger(value, name);
  if (parsed === undefined) return undefined;
  if (!Number.isSafeInteger(parsed) || parsed < 0) {
    throw new CliError(`Invalid ${name}. Expected a non-negative integer.`);
  }
  return parsed;
}

type IntegerRange<T extends number> = {
  readonly min: T;
  readonly max: T;
  readonly includes: (value: number) => value is T;
};

/** An inclusive integer range whose members are all of type `T`. */
function integerRange<T extends number = number>(
  min: NoInfer<T>,
  max: NoInfer<T>,
): IntegerRange<T> {
  return {
    min,
    max,
    includes: (value): value is T => Number.isInteger(value) && value >= min && value <= max,
  };
}

const qrVersions = integerRange<QRCodeVersion>(1, 40);
const qrMasks = integerRange<QRCodeMask>(0, 7);
const microMasks = integerRange<QRCodeMicroMask>(0, 3);
const jpegQualities = integerRange(1, 100);

function optionalIntegerInRange<T extends number>(
  value: string | undefined,
  name: string,
  range: IntegerRange<T>,
): T | undefined {
  const parsed = optionalInteger(value, name);
  if (parsed === undefined) return undefined;
  if (!range.includes(parsed)) {
    throw new CliError(`Invalid ${name}. Expected an integer from ${range.min} to ${range.max}.`);
  }
  return parsed;
}

function optionalInteger(value: string | undefined, name: string): number | undefined {
  if (value === undefined) return undefined;
  if (!/^-?\d+$/.test(value)) throw new CliError(`Invalid ${name}. Expected an integer.`);
  return Number.parseInt(value, 10);
}

function optionalHexColor(value: string | undefined, name: string): HexColor | undefined {
  if (value === undefined) return undefined;
  if (!isHexColor(value, /^#[0-9a-f]{6}(?:[0-9a-f]{2})?$/i)) {
    throw new CliError(`Invalid ${name}. Expected an RGB or RGBA hex color like #111111.`);
  }
  return value;
}

function optionalOpaqueHexColor(value: string | undefined, name: string): HexColor | undefined {
  if (value === undefined) return undefined;
  if (!isHexColor(value, /^#[0-9a-f]{6}(?:ff)?$/i)) {
    throw new CliError(`Invalid ${name}. Expected an opaque RGB hex color like #ffffff.`);
  }
  return value;
}

function isHexColor(value: string, pattern: RegExp): value is HexColor {
  return pattern.test(value);
}
