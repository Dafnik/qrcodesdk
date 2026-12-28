import {Buffer} from 'node:buffer';
import {beforeAll, describe, expect, test, vi} from 'vite-plus/test';

import {qrcode} from '@qrcodesdk/core/matrix';
import {microQR} from '@qrcodesdk/core/micro';
import {rMQR} from '@qrcodesdk/core/rmqr';
import {QRCodeSVGRenderer} from '@qrcodesdk/core/svg';
import {QRCodeTextRenderer} from '@qrcodesdk/core/text';
import {
  QRCodeGIFRenderer,
  QRCodeJPEGRenderer,
  QRCodePNGRenderer,
  QRCodeWebPRenderer,
} from '@qrcodesdk/node';

import packageJson from '../package.json' with {type: 'json'};
import {isCancel} from '../src/prompts';
import {type CliRuntime, type WritableTarget, runCli} from '../src/run-cli';

const ANSI_PATTERN = new RegExp(`${String.fromCodePoint(27)}\\[[\\d;]+m`, 'g');

type WriteRecord = {
  readonly path: string;
  readonly data: string | Uint8Array;
};

function createWritable() {
  const chunks: Array<string | Uint8Array> = [];
  const target: WritableTarget = {
    write(chunk) {
      chunks.push(chunk);
      return true;
    },
  };

  return {
    target,
    text() {
      return chunks
        .map((chunk) => (typeof chunk === 'string' ? chunk : Buffer.from(chunk).toString('utf8')))
        .join('');
    },
  };
}

function createRuntime(): CliRuntime & {
  readonly files: WriteRecord[];
  readonly stdoutText: () => string;
  readonly stderrText: () => string;
} {
  const stdout = createWritable();
  const stderr = createWritable();
  const files: WriteRecord[] = [];

  return {
    stdout: stdout.target,
    stderr: stderr.target,
    stdoutIsTTY: true,
    environment: {},
    interactive: false,
    async writeFile(path, data) {
      files.push({path, data});
    },
    files,
    stdoutText: stdout.text,
    stderrText: stderr.text,
  };
}

type PromptAdapter = NonNullable<CliRuntime['prompts']>;

function createInteractiveRuntime(answers: {
  readonly text?: string;
  readonly select?: Awaited<ReturnType<PromptAdapter['select']>>;
}) {
  const prompted: string[] = [];
  const prompts: PromptAdapter = {
    async text({message}) {
      prompted.push(message);
      if (answers.text === undefined) throw new Error(`Unexpected prompt: ${message}`);
      return answers.text;
    },
    async select({message}) {
      prompted.push(message);
      if (answers.select === undefined) throw new Error(`Unexpected prompt: ${message}`);
      return answers.select;
    },
    isCancel,
    cancel() {},
  };
  return {...createRuntime(), interactive: true, prompts, prompted};
}

test('auto is selectable with optional optimization and concrete modes bypass it', async () => {
  const payload = 'ABCD12345678901234567890abcd';
  const render = async (...flags: string[]) => {
    const runtime = createRuntime();
    await expect(runCli([payload, '--ansi', 'off', ...flags], runtime)).resolves.toBe(0);
    return runtime.stdoutText();
  };
  const defaultOutput = await render();
  const optimized = await render('--mode', 'auto', '--optimize-segments');
  expect(await render('--mode', 'auto')).toBe(defaultOutput);
  expect(await render('--optimize-segments')).toBe(optimized);
  expect(optimized).not.toBe(defaultOutput);
  expect(await render('--optimize-segments', '--no-optimize-segments')).toBe(defaultOutput);
  expect(await render('--no-optimize-segments', '--optimize-segments')).toBe(optimized);
  expect(await render('--mode', 'octet', '--optimize-segments')).toBe(defaultOutput);
});

test('Kanji mode is opt-in and combines with segment optimization', async () => {
  const render = async (payload: string, ...flags: string[]) => {
    const runtime = createRuntime();
    await expect(runCli([payload, '--ansi', 'off', ...flags], runtime)).resolves.toBe(0);
    return runtime.stdoutText();
  };
  const octet = await render('東京タワー');
  const kanji = await render('東京タワー', '--kanji');
  expect(kanji).not.toBe(octet);
  expect(await render('東京タワー', '--mode', 'kanji')).toBe(kanji);
  expect(await render('東京タワー', '--kanji', '--no-kanji')).toBe(octet);
  expect(await render('東京タワー', '--mode', 'octet', '--kanji')).toBe(octet);
  expect(await render('東京タワー123', '--kanji', '--optimize-segments')).not.toBe(
    await render('東京タワー123', '--optimize-segments'),
  );

  const runtime = createRuntime();
  await expect(runCli(['abc', '--mode', 'kanji'], runtime)).resolves.toBe(1);
});

describe('runCli', () => {
  beforeAll(() => {
    vi.stubGlobal('__QRCODESDK_CLI_VERSION__', packageJson.version);
  });

  test('prints the CLI package version with -V', async () => {
    const runtime = createRuntime();

    await expect(runCli(['-V'], runtime)).resolves.toBe(0);

    expect(runtime.files).toEqual([]);
    expect(runtime.stdoutText()).toBe(`${packageJson.version}\n`);
    expect(runtime.stderrText()).toBe('');
  });

  test('has no long form of the CLI version flag', async () => {
    const runtime = createRuntime();

    await expect(runCli(['--cli-version'], runtime)).resolves.toBe(1);

    expect(runtime.stdoutText()).toBe('');
    expect(runtime.stderrText()).toContain('--cli-version');
  });

  test('treats -V after the argument delimiter as the payload', async () => {
    const runtime = createRuntime();
    const explicit = createRuntime();

    await expect(runCli(['--', '-V'], runtime)).resolves.toBe(0);
    await expect(runCli(['--payload=-V'], explicit)).resolves.toBe(0);

    expect(runtime.stdoutText()).toBe(explicit.stdoutText());
  });

  test.each(['-h', '--help'])('prints help with %s', async (flag) => {
    const runtime = createRuntime();
    await expect(runCli([flag], runtime)).resolves.toBe(0);
    expect(runtime.stdoutText()).toContain('Usage: qrc [payload] [options]');
    expect(runtime.stdoutText()).toContain('--no-eci');
    expect(runtime.stdoutText()).toContain('--version <version>');
    expect(runtime.stdoutText()).toContain('--symbol <symbol>');
    expect(runtime.stderrText()).toBe('');
    expect(runtime.files).toEqual([]);
  });

  test.each(['-ocode.svg', '-o'])(
    'supports equals syntax and output alias %s',
    async (outputFlag) => {
      const runtime = createRuntime();
      const outputArgs = outputFlag === '-o' ? ['-o', 'code.svg'] : [outputFlag];
      await expect(
        runCli(['--payload=HELLO', '--format=svg', ...outputArgs], runtime),
      ).resolves.toBe(0);
      expect(runtime.files[0]).toMatchObject({path: 'code.svg'});
      expect(String(runtime.files[0]!.data)).toContain('<svg ');
    },
  );

  test('accepts option-like payloads after the argument delimiter', async () => {
    const runtime = createRuntime();
    const explicit = createRuntime();
    await expect(runCli(['--', '--eci'], runtime)).resolves.toBe(0);
    await expect(runCli(['--payload=--eci'], explicit)).resolves.toBe(0);
    expect(runtime.stdoutText()).toBe(explicit.stdoutText());
  });

  test.each(['-hello', '--eci', '--'])(
    'accepts a separately supplied dash-prefixed payload %s',
    async (payload) => {
      const runtime = createRuntime();
      const explicit = createRuntime();
      await expect(runCli(['--payload', payload], runtime)).resolves.toBe(0);
      await expect(runCli([`--payload=${payload}`], explicit)).resolves.toBe(0);
      expect(runtime.stdoutText()).toBe(explicit.stdoutText());
    },
  );

  test.each([
    ['HELLO', '--unknown'],
    ['HELLO', 'WORLD'],
    ['--', '--version', '-1'],
    ['HELLO', '--eci=true'],
  ])('rejects invalid argument combinations %j', async (...argv) => {
    const runtime = createRuntime();
    await expect(runCli(argv, runtime)).resolves.toBe(1);
    expect(runtime.stdoutText()).toBe('');
    expect(runtime.stderrText()).not.toBe('');
    expect(runtime.files).toEqual([]);
  });

  test.each([true, false])('uses the last ECI switch when enabled=%s', async (enabled) => {
    const runtime = createRuntime();
    const explicit = createRuntime();
    const switches = enabled ? ['--no-eci', '--eci'] : ['--eci', '--no-eci'];
    await expect(runCli(['Grüße', ...switches], runtime)).resolves.toBe(0);
    await expect(runCli(['Grüße', enabled ? '--eci' : '--no-eci'], explicit)).resolves.toBe(0);
    expect(runtime.stdoutText()).toBe(explicit.stdoutText());
  });

  test('prints terminal text to stdout by default', async () => {
    const runtime = createRuntime();

    await expect(runCli(['HELLO WORLD'], runtime)).resolves.toBe(0);

    expect(runtime.files).toEqual([]);
    expect(runtime.stdoutText()).toContain('\u001b[38;2;0;0;0m');
    expect(runtime.stdoutText()).toContain('\u001b[48;2;255;255;255m');
    expect(runtime.stdoutText()).toMatch(/[▀▄█]/);
    expect(runtime.stderrText()).toBe('');
  });

  test('accepts --payload as an alternative to positional payload', async () => {
    const runtime = createRuntime();

    await expect(runCli(['--payload', 'HELLO WORLD'], runtime)).resolves.toBe(0);

    expect(runtime.stdoutText()).toContain('\u001b[38;2;0;0;0m');
  });

  test('disables ANSI when stdout is not a TTY', async () => {
    const runtime = {...createRuntime(), stdoutIsTTY: false};

    await expect(runCli(['HELLO WORLD'], runtime)).resolves.toBe(0);

    expect(runtime.stdoutText()).not.toContain('\u001b[');
  });

  test('disables ANSI when NO_COLOR is present', async () => {
    const runtime = {...createRuntime(), environment: {NO_COLOR: ''}};

    await expect(runCli(['HELLO WORLD'], runtime)).resolves.toBe(0);

    expect(runtime.stdoutText()).not.toContain('\u001b[');
  });

  test.each([
    {args: ['--ansi', 'blocks'], stdoutIsTTY: false, environment: {}},
    {args: ['--ansi', 'blocks'], stdoutIsTTY: true, environment: {NO_COLOR: '1'}},
    {args: ['--ansi', 'background'], stdoutIsTTY: false, environment: {NO_COLOR: '1'}},
  ])('lets explicit ANSI flags override the output environment', async (scenario) => {
    const runtime = {...createRuntime(), ...scenario};

    await expect(runCli(['HELLO WORLD', ...scenario.args], runtime)).resolves.toBe(0);

    expect(runtime.stdoutText()).toContain('\u001b[');
  });

  test.each([
    {name: 'text', args: ['--ansi', 'off']},
    {name: 'SVG', args: ['--output', 'code.svg']},
    {name: 'PNG', args: ['--output', 'code.png']},
    {name: 'WebP', args: ['--output', 'code.webp']},
    {name: 'GIF', args: ['--output', 'code.gif']},
    {name: 'JPEG', args: ['--output', 'code.jpg']},
  ])('defaults $name output to no ECI and supports explicit opt-in', async ({args}) => {
    const defaultRuntime = createRuntime();
    const explicitFalseRuntime = createRuntime();
    const enabledRuntime = createRuntime();

    await expect(runCli(['Grüße', '--mask', '0', ...args], defaultRuntime)).resolves.toBe(0);
    await expect(
      runCli(['Grüße', '--mask', '0', '--no-eci', ...args], explicitFalseRuntime),
    ).resolves.toBe(0);
    await expect(runCli(['Grüße', '--mask', '0', '--eci', ...args], enabledRuntime)).resolves.toBe(
      0,
    );

    const output = (runtime: ReturnType<typeof createRuntime>) =>
      runtime.files[0]?.data ?? runtime.stdoutText();
    expect(output(explicitFalseRuntime)).toEqual(output(defaultRuntime));
    expect(output(enabledRuntime)).not.toEqual(output(defaultRuntime));
  });

  test('accepts a payload after the ECI flag', async () => {
    const runtime = createRuntime();

    await expect(runCli(['--eci', 'Grüße', '--ansi', 'off'], runtime)).resolves.toBe(0);

    expect(runtime.stdoutText()).not.toBe('');
  });

  test.each([
    {name: 'default options', args: [], compact: true, ansi: true},
    {name: 'full layout', args: ['--layout', 'full'], compact: false, ansi: true},
    {name: 'ANSI off', args: ['--ansi', 'off'], compact: true, ansi: false},
    {
      name: 'full layout with ANSI off',
      args: ['--layout', 'full', '--ansi', 'off'],
      compact: false,
      ansi: false,
    },
  ])('supports text renderer options with $name', async ({args, compact, ansi}) => {
    const runtime = createRuntime();

    await expect(
      runCli(['HELLO WORLD', '--module-size', '1', '--quiet-zone', '0', ...args], runtime),
    ).resolves.toBe(0);

    const output = runtime.stdoutText();
    const visibleLines = output.replaceAll(ANSI_PATTERN, '').split('\n').slice(0, -1);

    expect(output.includes('\u001b[')).toBe(ansi);
    expect(visibleLines).toHaveLength(compact ? 11 : 21);
    expect(Array.from(visibleLines[0]!)).toHaveLength(compact ? 21 : 42);
  });

  test('uses custom colors for ANSI terminal output', async () => {
    const runtime = createRuntime();

    await expect(
      runCli(['HELLO WORLD', '--foreground', '#1a2b3c', '--background', '#ddeeff'], runtime),
    ).resolves.toBe(0);

    expect(runtime.stdoutText()).toContain('\u001b[38;2;26;43;60m');
    expect(runtime.stdoutText()).toContain('\u001b[48;2;221;238;255m');
  });

  test('renders ANSI-background-only terminal output', async () => {
    const runtime = createRuntime();

    await expect(
      runCli(
        [
          'HELLO WORLD',
          '--ansi',
          'background',
          '--module-size',
          '1',
          '--quiet-zone',
          '0',
          '--foreground',
          '#1a2b3c',
          '--background',
          '#ddeeff',
        ],
        runtime,
      ),
    ).resolves.toBe(0);

    const output = runtime.stdoutText();
    const visibleLines = output.replaceAll(ANSI_PATTERN, '').split('\n').slice(0, -1);

    expect(output).toContain('\u001b[48;2;26;43;60m');
    expect(output).toContain('\u001b[48;2;221;238;255m');
    expect(output).not.toContain('\u001b[38;');
    expect(output).not.toMatch(/[▀▄█]/);
    expect(visibleLines).toHaveLength(21);
    expect(Array.from(visibleLines[0]!)).toHaveLength(42);
  });

  test('rejects a layout with ANSI-background output', async () => {
    const runtime = createRuntime();

    await expect(
      runCli(['HELLO WORLD', '--ansi', 'background', '--layout', 'full'], runtime),
    ).resolves.toBe(1);

    expect(runtime.stderrText()).toContain('layout');
  });

  test('rejects invalid and missing ANSI modes', async () => {
    const invalid = createRuntime();
    const missing = createRuntime();

    await expect(runCli(['HELLO WORLD', '--ansi', 'yes'], invalid)).resolves.toBe(1);
    await expect(runCli(['HELLO WORLD', '--ansi'], missing)).resolves.toBe(1);

    expect(invalid.stderrText()).toContain('Expected one of: off, blocks, background');
    expect(missing.stderrText()).toContain("option '--ansi <mode>' argument missing");
  });

  test('rejects conflicting positional and option payload', async () => {
    const runtime = createRuntime();

    await expect(runCli(['HELLO', '--payload', 'WORLD'], runtime)).resolves.toBe(1);

    expect(runtime.stderrText()).toContain('Pass QR payload either as [payload] or --payload');
    expect(runtime.stderrText()).not.toContain('empty');
  });

  test.each([
    {argv: ['', '--payload', 'WORLD'], source: '[payload]'},
    {argv: ['HELLO', '--payload', ''], source: '--payload'},
  ])('names the empty value of conflicting payloads $argv', async ({argv, source}) => {
    const runtime = createRuntime();

    await expect(runCli([...argv, '--output', 'code.svg'], runtime)).resolves.toBe(1);

    expect(runtime.stderrText()).toContain(
      `not both with different values. The ${source} value is empty.`,
    );
    expect(runtime.files).toEqual([]);
  });

  describe.each([
    {name: 'positional', argv: ['']},
    {name: 'delimited positional', argv: ['--', '']},
    {name: '--payload', argv: ['--payload', '']},
    {name: '--payload=', argv: ['--payload=']},
    {name: 'positional and --payload', argv: ['', '--payload', '']},
  ])('empty $name payload', ({argv}) => {
    test.each([
      {output: []},
      {output: ['--output', 'code.svg']},
      {output: ['--output', 'code.png']},
      {output: ['--output', 'code.out']},
      {output: ['--format', 'svg']},
    ])('fails without output or a prompt for $output', async ({output}) => {
      for (const runtime of [
        {...createRuntime(), prompted: []},
        createInteractiveRuntime({text: 'HELLO WORLD', select: 'svg'}),
      ]) {
        await expect(runCli([...output, ...argv], runtime)).resolves.toBe(1);

        expect(runtime.stderrText()).toContain('The QR payload is empty.');
        expect(runtime.stderrText()).not.toContain('Missing');
        expect(runtime.stdoutText()).toBe('');
        expect(runtime.files).toEqual([]);
        expect(runtime.prompted).toEqual([]);
      }
    });
  });

  test.each([' ', '\t', '\n'])('keeps the whitespace-only payload %j', async (payload) => {
    const positional = createRuntime();
    const option = createRuntime();
    const expected = qrcode(payload).render(
      QRCodeSVGRenderer({style: {moduleSize: 1, quietZone: 2}}),
    );

    await expect(runCli([payload, '--output', 'code.svg'], positional)).resolves.toBe(0);
    await expect(runCli(['--payload', payload, '--output', 'code.svg'], option)).resolves.toBe(0);

    expect(positional.files).toEqual([{path: 'code.svg', data: expected}]);
    expect(option.files).toEqual(positional.files);
  });

  test('infers SVG output from the output extension', async () => {
    const runtime = createRuntime();

    await expect(runCli(['HELLO WORLD', '--output', 'code.svg'], runtime)).resolves.toBe(0);

    expect(runtime.stdoutText()).toBe('');
    expect(runtime.files).toHaveLength(1);
    expect(runtime.files[0]).toMatchObject({path: 'code.svg'});
    expect(String(runtime.files[0]!.data)).toContain('<svg ');
    expect(runtime.stderrText()).toContain('Wrote code.svg');
  });

  test('writes PNG output as a binary buffer', async () => {
    const runtime = createRuntime();

    await expect(
      runCli(['HELLO WORLD', '--format', 'png', '--output', 'code.png'], runtime),
    ).resolves.toBe(0);

    expect(runtime.files).toHaveLength(1);
    const data = runtime.files[0]!.data;
    expect(Buffer.isBuffer(data)).toBe(true);
    expect(Buffer.from(data).subarray(1, 4).toString('utf8')).toBe('PNG');
  });

  test.each([
    {format: 'webp', signature: 'RIFF', offset: 0},
    {format: 'gif', signature: 'GIF89a', offset: 0},
  ])('infers $format output from the output extension', async ({format, signature, offset}) => {
    const runtime = createRuntime();

    await expect(runCli(['HELLO WORLD', '--output', `code.${format}`], runtime)).resolves.toBe(0);

    expect(runtime.files).toHaveLength(1);
    const data = runtime.files[0]!.data;
    expect(Buffer.isBuffer(data)).toBe(true);
    expect(
      Buffer.from(data)
        .subarray(offset, offset + signature.length)
        .toString('latin1'),
    ).toBe(signature);
    expect(runtime.stderrText()).toContain(`Wrote code.${format}`);
  });

  test.each(['code.jpg', 'code.jpeg', 'CODE.JPG'])('infers JPEG output from %s', async (output) => {
    const runtime = createRuntime();

    await expect(runCli(['HELLO WORLD', '--output', output], runtime)).resolves.toBe(0);

    const data = Buffer.from(runtime.files[0]!.data);
    expect([...data.subarray(0, 2)]).toEqual([0xff, 0xd8]);
    expect(data.toString('latin1', 6, 11)).toBe('JFIF\0');
    expect(runtime.stderrText()).toContain(`Wrote ${output}`);
  });

  test('applies JPEG quality and matte', async () => {
    const render = async (...args: string[]) => {
      const runtime = createRuntime();
      await expect(
        runCli(['HELLO WORLD', '--format', 'jpeg', '-o', 'code', ...args], runtime),
      ).resolves.toBe(0);
      return Buffer.from(runtime.files[0]!.data);
    };
    const transparent = ['--background', '#ffffff00', '--module-size', '8'];

    const defaults = await render(...transparent);
    expect(await render(...transparent, '--quality', '92', '--matte', '#ffffff')).toEqual(defaults);
    expect((await render(...transparent, '--quality', '20')).length).toBeLessThan(defaults.length);
    expect(await render(...transparent, '--matte', '#336699')).not.toEqual(defaults);
  });

  test.each([
    {args: ['--quality', '0'], message: 'Invalid quality. Expected an integer from 1 to 100.'},
    {args: ['--quality', '101'], message: 'Invalid quality. Expected an integer from 1 to 100.'},
    {args: ['--quality', 'high'], message: 'Invalid quality. Expected an integer.'},
    {
      args: ['--matte', '#ffffff80'],
      message: 'Invalid matte. Expected an opaque RGB hex color like #ffffff.',
    },
    {
      args: ['--matte', '#fff'],
      message: 'Invalid matte. Expected an opaque RGB hex color like #ffffff.',
    },
  ])('rejects invalid JPEG options: $args', async ({args, message}) => {
    const runtime = createRuntime();

    await expect(runCli(['HELLO WORLD', '-o', 'code.jpg', ...args], runtime)).resolves.toBe(1);

    expect(runtime.stderrText()).toContain(message);
    expect(runtime.files).toHaveLength(0);
  });

  test.each([
    {args: ['--quality', '80'], flag: 'quality'},
    {args: ['--matte', '#000000'], flag: 'matte'},
    {args: ['--output', 'code.png', '--quality', '80'], flag: 'quality'},
    {args: ['--output', 'code.svg', '--matte', '#000000'], flag: 'matte'},
  ])('rejects $flag for output other than JPEG', async ({args, flag}) => {
    const runtime = createRuntime();

    await expect(runCli(['HELLO WORLD', ...args], runtime)).resolves.toBe(1);

    expect(runtime.stderrText()).toContain(`--${flag} is only supported with jpeg output.`);
  });

  test.each([
    {args: ['--output', 'code.png', '--aria-label', 'Scan me'], flag: 'aria-label', formats: 'svg'},
    {args: ['--output', 'code.jpg', '--title', 'QR code'], flag: 'title', formats: 'svg'},
    {args: ['--title', 'QR code'], flag: 'title', formats: 'svg'},
    {args: ['--output', 'code.svg', '--layout', 'full'], flag: 'layout', formats: 'text'},
    {args: ['--output', 'code.png', '--ansi', 'off'], flag: 'ansi', formats: 'text'},
    {
      args: ['--format', 'text', '--output', 'code.txt'],
      flag: 'output',
      formats: 'svg, png, webp, gif, or jpeg',
    },
  ])('rejects --$flag for output other than $formats', async ({args, flag, formats}) => {
    const runtime = createRuntime();

    await expect(runCli(['HELLO WORLD', ...args], runtime)).resolves.toBe(1);

    expect(runtime.stderrText()).toContain(`--${flag} is only supported with ${formats} output.`);
    expect(runtime.files).toEqual([]);
    expect(runtime.stdoutText()).toBe('');
  });

  test('applies SVG accessibility options', async () => {
    const runtime = createRuntime();

    await expect(
      runCli(
        ['HELLO WORLD', '-o', 'code.svg', '--aria-label', 'Scan me', '--title', 'QR code'],
        runtime,
      ),
    ).resolves.toBe(0);

    expect(String(runtime.files[0]!.data)).toContain('aria-label="Scan me"');
    expect(String(runtime.files[0]!.data)).toContain('<title>QR code</title>');
  });

  test.each([
    {args: ['--payload'], message: "option '--payload <value>' argument missing"},
    {args: ['HELLO', '-o'], message: "option '--output <path>' argument missing"},
  ])('reports a missing option value for $args', async ({args, message}) => {
    const runtime = createRuntime();

    await expect(runCli(args, runtime)).resolves.toBe(1);

    expect(runtime.stderrText()).toContain(message);
  });

  test('rejects invalid range options', async () => {
    const runtime = createRuntime();

    await expect(runCli(['HELLO WORLD', '--version', '41'], runtime)).resolves.toBe(1);

    expect(runtime.stderrText()).toContain('Expected an integer from 1 to 40');
  });

  test.each([
    {args: ['--module-size', '0'], message: 'Invalid module-size. Expected a positive integer.'},
    {args: ['--quiet-zone', '-1'], message: 'Invalid quiet-zone. Expected a non-negative integer.'},
    {
      args: ['--foreground', '#fff'],
      message: 'Invalid foreground. Expected an RGB or RGBA hex color like #111111.',
    },
    {
      args: ['--background', '#gggggg'],
      message: 'Invalid background. Expected an RGB or RGBA hex color like #111111.',
    },
  ])('rejects invalid styling options: $args', async ({args, message}) => {
    const runtime = createRuntime();

    await expect(runCli(['HELLO WORLD', ...args], runtime)).resolves.toBe(1);

    expect(runtime.stderrText()).toContain(message);
  });

  test('fails instead of prompting in non-interactive mode', async () => {
    const runtime = createRuntime();

    await expect(runCli([], runtime)).resolves.toBe(1);

    expect(runtime.stderrText()).toContain('Missing QR payload');
  });

  test('requires an explicit format when an output extension is ambiguous', async () => {
    const runtime = createRuntime();

    await expect(runCli(['HELLO WORLD', '--output', 'code.out'], runtime)).resolves.toBe(1);

    expect(runtime.stderrText()).toContain('Unable to infer output format');
  });

  test('prompts for missing payload in interactive mode', async () => {
    const runtime = createInteractiveRuntime({text: 'HELLO WORLD'});

    await expect(runCli([], runtime)).resolves.toBe(0);

    expect(runtime.prompted).toEqual(['QR payload']);
    expect(runtime.stdoutText()).toContain('\u001b[38;2;0;0;0m');
  });

  test('prompts for an ambiguous output format, then validates its flags', async () => {
    const runtime = createInteractiveRuntime({select: 'png'});

    await expect(
      runCli(['HELLO WORLD', '--output', 'code.out', '--quality', '80'], runtime),
    ).resolves.toBe(1);

    expect(runtime.prompted).toEqual(['Output format']);
    expect(runtime.stderrText()).toContain('--quality is only supported with jpeg output.');
    expect(runtime.files).toEqual([]);
  });

  test('rejects empty prompted output paths', async () => {
    const runtime = createInteractiveRuntime({text: ''});

    await expect(runCli(['HELLO WORLD', '--format', 'svg'], runtime)).resolves.toBe(1);

    expect(runtime.stderrText()).toContain('Missing --output for svg output');
  });

  test.each([
    {args: ['--ansi', 'yes'], message: 'Invalid ansi'},
    {args: ['--layout', 'wide'], message: 'Invalid layout'},
    {args: ['--symbol', 'bad'], message: 'Invalid symbol'},
    {args: ['--mask', '9'], message: 'Invalid mask'},
    {args: ['--mode', 'binary'], message: 'Invalid mode'},
    {args: ['--version', '41'], message: 'Invalid version'},
    {args: ['--quiet-zone', '-1'], message: 'Invalid quiet-zone'},
    {args: ['--foreground', '#fff'], message: 'Invalid foreground'},
    {args: ['--format', 'svg', '--quality', 'high'], message: 'Invalid quality'},
    {args: ['--format', 'svg', '--quality', '80'], message: '--quality is only supported'},
    {args: ['--format', 'svg', '--ansi', 'off'], message: '--ansi is only supported'},
    {args: ['--ansi', 'background', '--layout', 'full'], message: '--layout cannot be combined'},
    {args: ['--symbol', 'micro', '--eci'], message: '--eci is not supported'},
    {
      args: ['--symbol', 'rmqr', '--error-correction', 'L', '--format', 'svg'],
      message: 'Expected M or H for rMQR codes',
    },
  ])('rejects invalid flags $args before prompting', async ({args, message}) => {
    const runtime = createInteractiveRuntime({text: 'HELLO WORLD', select: 'svg'});

    await expect(runCli(args, runtime)).resolves.toBe(1);

    expect(runtime.prompted).toEqual([]);
    expect(runtime.stderrText()).toContain(message);

    // An empty payload does not hide the invalid flag.
    const emptyPayload = createRuntime();
    await expect(runCli(['', ...args], emptyPayload)).resolves.toBe(1);
    expect(emptyPayload.stderrText()).toContain(message);
  });

  test('cancels a prompt', async () => {
    const cancelled: string[] = [];
    const runtime = createInteractiveRuntime({});
    const prompts: PromptAdapter = {
      ...runtime.prompts,
      async text() {
        return Symbol('cancel');
      },
      isCancel: (value): value is symbol => typeof value === 'symbol',
      cancel(message) {
        cancelled.push(message);
      },
    };

    await expect(runCli([], {...runtime, prompts})).resolves.toBe(1);

    expect(cancelled).toEqual(['Cancelled']);
    expect(runtime.stderrText()).toContain('Cancelled.');
  });
});

const symbolScenarios = [
  {
    name: 'micro',
    flags: ['--version', 'M4', '--mask', '2'],
    symbol: microQR({version: 'M4', mask: 2}),
  },
  {name: 'rmqr', flags: ['--version', 'R7x43'], symbol: rMQR({version: 'R7x43'})},
  {name: 'rmqr', flags: ['--version', 'R7'], symbol: rMQR({version: 'R7'})},
  {name: 'micro', flags: [], symbol: microQR()},
  {name: 'rmqr', flags: [], symbol: rMQR()},
] as const;

for (const {name, flags, symbol} of symbolScenarios) {
  test.each(['text', 'svg', 'png', 'webp', 'gif', 'jpeg'] as const)(
    `renders ${name} ${flags.join(' ')} as %s using the SDK symbol`,
    async (format) => {
      const runtime = createRuntime();
      const outputFlags = format === 'text' ? ['--ansi', 'off'] : ['--output', `code.${format}`];
      await expect(
        runCli(['12345', '--symbol', name, ...flags, ...outputFlags], runtime),
      ).resolves.toBe(0);
      const builder = qrcode('12345').options({symbol});
      const style = {moduleSize: 1, quietZone: 2};
      if (format === 'text') {
        expect(runtime.stdoutText()).toBe(
          `${builder.render(QRCodeTextRenderer({style, ansi: false}))}\n`,
        );
      } else if (format === 'svg') {
        expect(runtime.files[0]!.data).toBe(builder.render(QRCodeSVGRenderer({style})));
      } else {
        const renderer = {
          png: QRCodePNGRenderer,
          webp: QRCodeWebPRenderer,
          gif: QRCodeGIFRenderer,
          jpeg: QRCodeJPEGRenderer,
        }[format];
        expect(runtime.files[0]!.data).toEqual(builder.render(renderer({style})));
      }
    },
  );
}

test('explicit qr symbol preserves the default output', async () => {
  const implicit = createRuntime();
  const explicit = createRuntime();
  await expect(runCli(['HELLO'], implicit)).resolves.toBe(0);
  await expect(runCli(['HELLO', '--symbol', 'qr'], explicit)).resolves.toBe(0);
  expect(explicit.stdoutText()).toBe(implicit.stdoutText());
});

test.each([
  {flags: ['--symbol', 'invalid'], message: 'Invalid symbol'},
  {flags: ['--symbol'], message: 'argument missing'},
  {flags: ['--symbol', 'micro', '--version', '1'], message: 'Invalid version'},
  {flags: ['--symbol', 'micro', '--mask', '4'], message: 'Invalid mask'},
  {flags: ['--symbol', 'micro', '--eci'], message: '--eci is not supported'},
  {
    flags: ['--symbol', 'micro', '--optimize-segments'],
    message: '--optimize-segments is not supported',
  },
  {flags: ['--symbol', 'micro', '--error-correction', 'H'], message: 'Micro QR'},
  {flags: ['--symbol', 'rmqr', '--version', 'R7x27'], message: 'rMQR.version'},
  {flags: ['--symbol', 'rmqr', '--version', '1'], message: 'rMQR.version'},
  {flags: ['--symbol', 'rmqr', '--mask', '0'], message: '--mask is not supported'},
  {flags: ['--symbol', 'rmqr', '--eci'], message: '--eci is not supported'},
  {
    flags: ['--symbol', 'rmqr', '--optimize-segments'],
    message: '--optimize-segments is not supported',
  },
  {flags: ['--symbol', 'rmqr', '--error-correction', 'L'], message: 'M or H'},
])('rejects incompatible symbol options $flags', async ({flags, message}) => {
  const runtime = createRuntime();
  await expect(runCli(['12345', '--output', 'code.svg', ...flags], runtime)).resolves.toBe(1);
  expect(runtime.stderrText()).toContain(message);
  expect(runtime.files).toHaveLength(0);
  expect(runtime.stdoutText()).toBe('');
});

test.each(['micro', 'rmqr'])(
  'supports Kanji mode and disabled standard-only flags for %s',
  async (symbol) => {
    const runtime = createRuntime();
    await expect(
      runCli(
        ['東京', '--symbol', symbol, '--mode', 'kanji', '--no-eci', '--no-optimize-segments'],
        runtime,
      ),
    ).resolves.toBe(0);
  },
);

test('does not fall back to a standard QR code for an oversized Micro QR payload', async () => {
  const runtime = createRuntime();
  await expect(runCli(['a'.repeat(100), '--symbol', 'micro'], runtime)).resolves.toBe(1);
  expect(runtime.stdoutText()).toBe('');
});
