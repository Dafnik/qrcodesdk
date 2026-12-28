import {atom, computed} from 'nanostores';

import type {QRCodeSVGOptions} from '@qrcodesdk/angular';
import {
  type QRCodeColor,
  QRCodeSVGRenderer,
  type QRCodeStandardMatrixOptions,
  QRCodeTextRenderer,
  type QRCodeTextRendererOptions,
  qrcode,
} from '@qrcodesdk/core';

import {createPackageManagerCommands} from '../../utils/package-manager-commands.mjs';
import {
  DEFAULT_BACKGROUND,
  DEFAULT_ERROR_CORRECTION_LEVEL,
  DEFAULT_FOREGROUND,
  colorsEqual,
  isOneOf,
  isQRCodeColor,
} from '../../utils/qrcode-values.ts';
import {
  applyWithPlaygroundKanji,
  assertPlaygroundKanjiAvailable,
  playgroundUsesKanji,
} from './playground-kanji.ts';
import {
  type PlaygroundMatrixInput,
  playgroundMatrixOptions,
  resolvePlaygroundMatrix,
  withSupportedErrorCorrectionLevel,
} from './playground-matrix.ts';
import {playgroundOptions} from './playground-options.ts';

export const CLI_LAUNCHERS = ['npm', 'installed', 'pnpm', 'viteplus', 'bun', 'yarn'] as const;
export const CLI_FORMATS = ['text', 'svg'] as const;
export const CLI_LAYOUTS = ['compact', 'full'] as const;
export const CLI_ANSI_MODES = ['off', 'blocks', 'background'] as const;
export type CliLauncher = (typeof CLI_LAUNCHERS)[number];

/** The CLI has no Micro QR fallback. */
export interface CliPlaygroundOptions
  extends
    Omit<QRCodeStandardMatrixOptions, 'kanji'>,
    Pick<
      PlaygroundMatrixInput,
      'micro' | 'microVersion' | 'microMask' | 'rmqr' | 'rmqrVersion' | 'optimizeSegments'
    > {
  /** Adds `--kanji`, so auto mode and optimized segments can use Kanji mode. */
  kanji?: boolean;
  payload: string;
  launcher: CliLauncher;
  format: (typeof CLI_FORMATS)[number];
  outputPath: string;
  /** Unset while the input is empty, which means the CLI default. */
  moduleSize?: number;
  /** Unset while the input is empty, which means the CLI default. */
  quietZone?: number;
  layout: (typeof CLI_LAYOUTS)[number];
  ansi: (typeof CLI_ANSI_MODES)[number];
  foreground?: QRCodeColor;
  background?: QRCodeColor;
  ariaLabel?: string;
  title?: string;
}

export const defaultCliOptions: CliPlaygroundOptions &
  Required<Pick<CliPlaygroundOptions, 'moduleSize' | 'quietZone'>> = {
  payload: 'https://qrcodesdk.dev',
  launcher: 'npm',
  format: 'text',
  outputPath: 'qrcode.svg',
  moduleSize: 1,
  quietZone: 2,
  layout: 'compact',
  ansi: 'blocks',
  eci: false,
};
export const cliPlaygroundOptions = atom<CliPlaygroundOptions>({...defaultCliOptions});
/** The module size and quiet zone in use, with the CLI defaults that empty inputs show. */
function cliSize({
  moduleSize = defaultCliOptions.moduleSize,
  quietZone = defaultCliOptions.quietZone,
}: CliPlaygroundOptions): {moduleSize: number; quietZone: number} {
  return {moduleSize, quietZone};
}
/** Merge edited CLI settings without changing the framework configuration. */
export function updateCliOptions(patch: Partial<CliPlaygroundOptions>): void {
  applyWithPlaygroundKanji(playgroundUsesKanji({...cliPlaygroundOptions.get(), ...patch}), () =>
    cliPlaygroundOptions.set(
      withSupportedErrorCorrectionLevel({...cliPlaygroundOptions.get(), ...patch}),
    ),
  );
}
/** Replace the CLI settings, after loading the Kanji table if they need it. */
export function setCliOptions(options: CliPlaygroundOptions): void {
  applyWithPlaygroundKanji(playgroundUsesKanji(options), () =>
    cliPlaygroundOptions.set(withSupportedErrorCorrectionLevel(options)),
  );
}
/** Restore CLI defaults while leaving the selected package and framework settings intact. */
export function resetCliOptions(): void {
  setCliOptions({...defaultCliOptions});
}

export interface TerminalRun {
  text: string;
  foreground?: string;
  background?: string;
}

/** Split terminal output into fixed rows and cells without depending on font glyph metrics. */
export function createTerminalRows(runs: readonly TerminalRun[]): TerminalRun[][] {
  const rows: TerminalRun[][] = [[]];
  for (const run of runs) {
    for (const character of run.text) {
      if (character === '\n') rows.push([]);
      else {
        const row = rows[rows.length - 1]!;
        const previous = row.at(-1);
        if (
          previous?.text[0] === character &&
          previous.foreground === run.foreground &&
          previous.background === run.background
        ) {
          previous.text += character;
        } else row.push({...run, text: character});
      }
    }
  }
  // The CLI's final newline moves the cursor below the QR code; it is not another QR row.
  if (rows[rows.length - 1]!.length === 0) rows.pop();
  return rows;
}

/** Only interpret the true-color and reset SGR sequences emitted by the core renderer. */
export function parseTerminalRuns(text: string): TerminalRun[] {
  const runs: TerminalRun[] = [];
  // oxlint-disable-next-line no-control-regex -- ANSI output contains the ESC control character.
  const sequence = /\u001b\[(0|(?:38|48);2;\d+;\d+;\d+)m/g;
  let foreground: string | undefined;
  let background: string | undefined;
  let offset = 0;
  for (const match of text.matchAll(sequence)) {
    if (match.index > offset)
      runs.push({text: text.slice(offset, match.index), foreground, background});
    if (match[1] === '0') {
      foreground = undefined;
      background = undefined;
    } else {
      const [kind, , red, green, blue] = match[1]!.split(';');
      const color = `rgb(${red}, ${green}, ${blue})`;
      if (kind === '38') foreground = color;
      else background = color;
    }
    offset = match.index + match[0].length;
  }
  if (offset < text.length) runs.push({text: text.slice(offset), foreground, background});
  return runs;
}

/** Quote one literal POSIX shell argument, rejecting NUL characters that shells cannot pass. */
export function quoteShellArgument(value: string): string {
  if (value.includes('\0')) throw new Error('Command values cannot contain NUL characters.');
  return "'" + value.replaceAll("'", "'\"'\"'") + "'";
}

/** Map CLI settings to SVG renderer options without framework styling or center images. */
export function createCliSVGOptions(options: CliPlaygroundOptions): QRCodeSVGOptions {
  return {
    matrix: playgroundMatrixOptions(options),
    style: {
      ...cliSize(options),
      foreground: options.foreground,
      background: options.background,
    },
    accessibility: {ariaLabel: options.ariaLabel, title: options.title},
  };
}

/** Resolve terminal styling, omitting layout for ANSI background mode and colors for ANSI off. */
export function createCliTextOptions(options: CliPlaygroundOptions): QRCodeTextRendererOptions {
  const style = cliSize(options);
  if (options.ansi === 'background') {
    return {
      style,
      ansi: {mode: 'background', foreground: options.foreground, background: options.background},
    };
  }
  return {
    style,
    layout: options.layout,
    ansi:
      options.ansi === 'off'
        ? false
        : {
            mode: 'blocks',
            foreground: options.foreground,
            background: options.background,
          },
  };
}

/**
 * Build a POSIX command with required and non-default arguments for the selected launcher.
 * Omitted ANSI blocks follow the CLI's TTY and NO_COLOR detection when run locally.
 */
export function generateCliCommand(options: CliPlaygroundOptions): string {
  const args = ['--payload', quoteShellArgument(options.payload)];
  if (options.format === 'svg')
    args.push('--format', 'svg', '--output', quoteShellArgument(options.outputPath));
  const matrix = resolvePlaygroundMatrix(options);
  if (matrix.mode !== undefined) args.push('--mode', matrix.mode);
  if (matrix.symbol !== 'standard') args.push('--symbol', matrix.symbol);
  if (matrix.symbol === 'standard' && matrix.optimizeSegments) args.push('--optimize-segments');
  // `--mode kanji` loads the Kanji table on its own.
  if (options.kanji && matrix.mode !== 'kanji') args.push('--kanji');
  if (
    matrix.errorCorrectionLevel !== undefined &&
    matrix.errorCorrectionLevel !== DEFAULT_ERROR_CORRECTION_LEVEL
  )
    args.push('--error-correction', matrix.errorCorrectionLevel);
  if (matrix.version !== undefined) args.push('--version', String(matrix.version));
  if (matrix.symbol !== 'rmqr' && matrix.mask !== undefined)
    args.push('--mask', String(matrix.mask));
  if (matrix.symbol === 'standard' && matrix.eci) args.push('--eci');
  const {moduleSize, quietZone} = cliSize(options);
  if (moduleSize !== defaultCliOptions.moduleSize) args.push('--module-size', String(moduleSize));
  if (quietZone !== defaultCliOptions.quietZone) args.push('--quiet-zone', String(quietZone));
  if (options.format === 'text') {
    if (options.ansi !== 'background' && options.layout !== defaultCliOptions.layout)
      args.push('--layout', options.layout);
    // Omitted block styling follows the CLI's terminal and NO_COLOR detection.
    if (options.ansi !== defaultCliOptions.ansi) args.push('--ansi', options.ansi);
  }
  if (options.format === 'svg' || options.ansi !== 'off') {
    if (options.foreground !== undefined && !colorsEqual(options.foreground, DEFAULT_FOREGROUND))
      args.push('--foreground', quoteShellArgument(options.foreground));
    if (options.background !== undefined && !colorsEqual(options.background, DEFAULT_BACKGROUND))
      args.push('--background', quoteShellArgument(options.background));
  }
  if (options.format === 'svg') {
    if (options.ariaLabel) args.push('--aria-label', quoteShellArgument(options.ariaLabel));
    if (options.title) args.push('--title', quoteShellArgument(options.title));
  }
  if (options.launcher === 'installed') return ['qrc', ...args].join(' ');
  const launcher = createPackageManagerCommands({
    packages: ['@qrcodesdk/cli'],
    mode: 'dlx',
    command: 'qrc',
    args,
  }).find(({id}) => id === options.launcher);
  if (!launcher) throw new Error('Choose a supported command launcher.');
  return launcher.command;
}

export type CliPreview =
  | {
      state: 'ready';
      command: string;
      svgOptions: QRCodeSVGOptions;
      text?: string;
      runs: TerminalRun[];
    }
  | {state: 'error'; message: string};

/** Validate and render a bounded browser preview, returning an error instead of stale output. */
export function createCliPreview(options: CliPlaygroundOptions): CliPreview {
  try {
    if (options.payload === '') throw new Error('Enter a payload. The CLI rejects an empty one.');
    if (!isOneOf(CLI_FORMATS, options.format)) throw new Error('Choose text or SVG output.');
    if (!isOneOf(CLI_ANSI_MODES, options.ansi)) throw new Error('Choose a supported ANSI mode.');
    const {moduleSize, quietZone} = cliSize(options);
    if (!Number.isSafeInteger(moduleSize) || moduleSize < 1)
      throw new Error('Module size must be a positive integer.');
    if (!Number.isSafeInteger(quietZone) || quietZone < 0)
      throw new Error('Quiet zone must be a non-negative integer.');
    for (const color of [options.foreground, options.background]) {
      if (color !== undefined && !isQRCodeColor(color))
        throw new Error('Colors must be RGB or RGBA hex values.');
    }
    if (options.format === 'svg' && !options.outputPath.trim())
      throw new Error('Enter an SVG output path.');
    assertPlaygroundKanjiAvailable(options);
    const command = generateCliCommand(options);
    const svgOptions = createCliSVGOptions(options);
    const builder = qrcode(options.payload).options(svgOptions.matrix);
    // Bound allocation in the browser without restricting the real CLI's capabilities.
    const matrix = builder.matrix();
    const size = (matrix.width + quietZone * 2) * moduleSize;
    if (size > 512)
      throw new Error(
        'This QR code exceeds the browser preview limit of 512 modules per side. Reduce module size or quiet zone.',
      );
    if (options.format === 'svg') {
      builder.render(
        QRCodeSVGRenderer({style: svgOptions.style, accessibility: svgOptions.accessibility}),
      );
      return {state: 'ready', command, svgOptions, runs: []};
    }
    const text = `${builder.render(QRCodeTextRenderer(createCliTextOptions(options)))}\n`;
    return {state: 'ready', command, svgOptions, text, runs: parseTerminalRuns(text)};
  } catch (error) {
    return {state: 'error', message: error instanceof Error ? error.message : String(error)};
  }
}

export const cliPreview = computed(
  [cliPlaygroundOptions, playgroundOptions],
  (options, framework) => (framework.packageName === 'cli' ? createCliPreview(options) : undefined),
);
