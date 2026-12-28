import assert from 'node:assert/strict';
import {describe, test} from 'node:test';

import {
  cliPlaygroundOptions,
  defaultCliOptions,
  resetCliOptions,
  updateCliOptions,
} from './cli-playground.ts';
import {playgroundKanjiSettled, playgroundKanjiTable} from './playground-kanji.ts';
import {
  defaultPlaygroundOptions,
  playgroundOpenSections,
  playgroundOptions,
  playgroundSize,
  playgroundView,
  resetQrOptions,
  setPlaygroundSectionOpen,
  updateQrOptions,
} from './playground-options.ts';
import {createPlaygroundSVGOptions} from './playground-renderer-options.ts';
import {
  readOpenSectionsFromSearchParams,
  readQrOptionsFromSearchParams,
  readViewFromSearchParams,
  startQrQuerySync,
  writeOpenSectionsToSearchParams,
  writeQrOptionsToSearchParams,
  writeViewToSearchParams,
} from './query-sync.ts';

describe('playground ECI query synchronization', () => {
  test('parses true and false values', () => {
    assert.equal(readQrOptionsFromSearchParams(new URLSearchParams('eci=true')).eci, true);
    assert.equal(readQrOptionsFromSearchParams(new URLSearchParams('eci=false')).eci, false);
  });

  test('falls back to the current default for missing or invalid values', () => {
    const enabledFallback = {...defaultPlaygroundOptions, eci: true};

    assert.equal(readQrOptionsFromSearchParams(new URLSearchParams(), enabledFallback).eci, true);
    assert.equal(
      readQrOptionsFromSearchParams(new URLSearchParams('eci=invalid'), enabledFallback).eci,
      true,
    );
    assert.equal(readQrOptionsFromSearchParams(new URLSearchParams('eci=invalid')).eci, false);
  });

  test('serializes enabled ECI and omits the false default', () => {
    const enabled = writeQrOptionsToSearchParams(
      new URLSearchParams(),
      {...defaultPlaygroundOptions, eci: true},
      defaultPlaygroundOptions,
    );
    const disabled = writeQrOptionsToSearchParams(
      new URLSearchParams('eci=true'),
      defaultPlaygroundOptions,
      defaultPlaygroundOptions,
    );

    assert.equal(enabled.get('eci'), 'true');
    assert.equal(disabled.has('eci'), false);
  });
});

describe('playground output query synchronization', () => {
  test('parses every output and maps the former image output to PNG', () => {
    for (const output of ['svg', 'png', 'webp', 'gif', 'jpeg', 'canvas'] as const) {
      assert.equal(
        readQrOptionsFromSearchParams(new URLSearchParams(`output=${output}`)).output,
        output,
      );
    }
    assert.equal(readQrOptionsFromSearchParams(new URLSearchParams('output=image')).output, 'png');
    assert.equal(
      readQrOptionsFromSearchParams(new URLSearchParams('output=jpg')).output,
      defaultPlaygroundOptions.output,
    );
  });

  test('parses JPEG quality from 1 to 100 and ignores other values', () => {
    for (const [value, quality] of [
      ['1', 1],
      ['75', 75],
      ['100', 100],
      ['0', undefined],
      ['101', undefined],
      ['50.5', undefined],
      ['high', undefined],
    ] as const) {
      assert.equal(
        readQrOptionsFromSearchParams(new URLSearchParams(`output=jpeg&quality=${value}`)).quality,
        quality,
      );
    }
  });
});

describe('playground size query synchronization', () => {
  test('loads the default of the symbol for invalid values, such as null from earlier links', () => {
    for (const value of ['null', '', '-3', '2.5', '1e']) {
      const params = new URLSearchParams({'module-size': value, 'quiet-zone': value});
      const standard = readQrOptionsFromSearchParams(params);
      assert.deepEqual(playgroundSize(standard), {moduleSize: 8, quietZone: 4}, value);

      for (const symbol of ['micro', 'rmqr']) {
        params.set(symbol, 'true');
        const options = readQrOptionsFromSearchParams(params);
        assert.deepEqual(playgroundSize(options), {moduleSize: 8, quietZone: 2}, value);
        params.delete(symbol);
      }
    }
  });

  test('keeps the standard quiet zone for links without one', () => {
    for (const query of ['', 'micro=true', 'rmqr=true']) {
      assert.equal(readQrOptionsFromSearchParams(new URLSearchParams(query)).quietZone, 4, query);
    }
  });

  test('writes empty inputs as defaults, so a reload keeps the same size and quiet zone', () => {
    for (const [symbol, quietZone] of [
      [{}, null],
      [{micro: true}, '2'],
      [{rmqr: true}, '2'],
    ] as const) {
      const options = {
        ...defaultPlaygroundOptions,
        ...symbol,
        moduleSize: undefined,
        quietZone: undefined,
      };
      const params = writeQrOptionsToSearchParams(
        new URLSearchParams('module-size=3&quiet-zone=null'),
        options,
        defaultPlaygroundOptions,
      );

      assert.equal(params.get('module-size'), null);
      assert.equal(params.get('quiet-zone'), quietZone);
      assert.deepEqual(
        playgroundSize(readQrOptionsFromSearchParams(params)),
        playgroundSize(options),
      );
    }
  });
});

test('live query synchronization restores both stores, debounces edits, and handles navigation', (context) => {
  context.mock.timers.enable({apis: ['setTimeout']});
  let url = new URL(
    'https://qrcodesdk.dev/playground/?package=cli&payload=Framework&cli-payload=Terminal&cli-format=svg&open=styling&view=code&other=keep',
  );
  let writes = 0;
  const events = new EventTarget();
  const previousWindow = Object.getOwnPropertyDescriptor(globalThis, 'window');
  const fakeWindow = {
    get location() {
      return {href: url.href, search: url.search};
    },
    history: {
      state: {retained: true},
      replaceState(_state: unknown, _title: string, next: URL) {
        url = new URL(next);
        writes++;
      },
    },
    addEventListener: events.addEventListener.bind(events),
    removeEventListener: events.removeEventListener.bind(events),
  };
  Object.defineProperty(globalThis, 'window', {value: fakeWindow, configurable: true});
  let cleanup: (() => void) | undefined;
  try {
    cleanup = startQrQuerySync({debounceMs: 150});
    assert.equal(startQrQuerySync(), cleanup);
    assert.equal(playgroundOptions.get().packageName, 'cli');
    assert.equal(playgroundOptions.get().payload, 'Framework');
    assert.equal(cliPlaygroundOptions.get().payload, 'Terminal');
    assert.equal(cliPlaygroundOptions.get().format, 'svg');
    assert.deepEqual(playgroundOpenSections.get(), ['styling']);
    assert.equal(playgroundView.get(), 'code');
    setPlaygroundSectionOpen('image', true);
    updateCliOptions({payload: 'Changed', launcher: 'bun'});
    updateQrOptions({moduleSize: 3});
    context.mock.timers.tick(149);
    assert.equal(writes, 0);
    context.mock.timers.tick(1);
    assert.equal(writes, 1);
    assert.equal(url.searchParams.get('cli-payload'), 'Changed');
    assert.equal(url.searchParams.get('cli-launcher'), 'bun');
    assert.equal(url.searchParams.get('module-size'), '3');
    assert.equal(url.searchParams.get('open'), 'image,styling');

    assert.equal(url.searchParams.get('view'), 'code');

    // Resetting values keeps the open sections, the selected view, and their parameters.
    resetQrOptions();
    resetCliOptions();
    context.mock.timers.tick(150);
    assert.equal(writes, 2);
    assert.equal(url.searchParams.get('module-size'), null);
    assert.equal(url.searchParams.get('open'), 'image,styling');
    assert.equal(url.searchParams.get('view'), 'code');
    assert.equal(playgroundView.get(), 'code');
    assert.equal(url.searchParams.get('other'), 'keep');

    // Simulate Back with an edit still pending. Navigation must cancel that write.
    updateCliOptions({payload: 'Pending'});
    url = new URL(
      'https://qrcodesdk.dev/playground/?package=vue&payload=Previous&cli-payload=Saved&cli-layout=full',
    );
    events.dispatchEvent(new Event('popstate'));
    assert.equal(playgroundOptions.get().packageName, 'vue');
    assert.equal(playgroundOptions.get().payload, 'Previous');
    assert.equal(cliPlaygroundOptions.get().payload, 'Saved');
    assert.equal(cliPlaygroundOptions.get().layout, 'full');
    assert.deepEqual(playgroundOpenSections.get(), []);
    assert.equal(playgroundView.get(), 'preview');
    context.mock.timers.tick(150);
    assert.equal(writes, 2);

    // Forward restores the CLI defaults when no CLI parameters are present.
    url = new URL('https://qrcodesdk.dev/playground/?package=cli');
    events.dispatchEvent(new Event('popstate'));
    assert.deepEqual(cliPlaygroundOptions.get(), defaultCliOptions);
    cleanup();
    updateCliOptions({payload: 'After cleanup'});
    context.mock.timers.tick(150);
    assert.equal(writes, 2);
  } finally {
    cleanup?.();
    if (previousWindow) Object.defineProperty(globalThis, 'window', previousWindow);
    else Reflect.deleteProperty(globalThis, 'window');
    playgroundOptions.set({...defaultPlaygroundOptions});
    playgroundOpenSections.set([]);
    playgroundView.set('preview');
    resetCliOptions();
  }
});

test('live query synchronization keeps a restored Kanji URL while the table loads', async (context) => {
  context.mock.timers.enable({apis: ['setTimeout']});
  let url = new URL('https://qrcodesdk.dev/playground/?payload=%E6%9D%B1%E4%BA%AC&kanji=true');
  let writes = 0;
  const events = new EventTarget();
  const previousWindow = Object.getOwnPropertyDescriptor(globalThis, 'window');
  const fakeWindow = {
    get location() {
      return {href: url.href, search: url.search};
    },
    history: {
      state: null,
      replaceState(_state: unknown, _title: string, next: URL) {
        url = new URL(next);
        writes++;
      },
    },
    addEventListener: events.addEventListener.bind(events),
    removeEventListener: events.removeEventListener.bind(events),
  };
  Object.defineProperty(globalThis, 'window', {value: fakeWindow, configurable: true});
  let cleanup: (() => void) | undefined;
  try {
    assert.equal(playgroundKanjiTable(), undefined);
    cleanup = startQrQuerySync({debounceMs: 150});
    // The restore waits for the table, so the store still holds the previous options.
    assert.notEqual(playgroundOptions.get().kanji, true);

    // A view change during the download must not write the options that predate the restore.
    playgroundView.set('code');
    context.mock.timers.tick(150);
    assert.equal(writes, 0);
    assert.equal(url.searchParams.get('kanji'), 'true');

    await playgroundKanjiSettled();
    await Promise.resolve();
    assert.equal(playgroundOptions.get().kanji, true);
    assert.equal(playgroundOptions.get().payload, '東京');
    assert.equal(writes, 0);

    context.mock.timers.tick(150);
    assert.equal(writes, 1);
    assert.equal(url.searchParams.get('kanji'), 'true');
    assert.equal(url.searchParams.get('payload'), '東京');
    assert.equal(url.searchParams.get('view'), 'code');
  } finally {
    cleanup?.();
    if (previousWindow) Object.defineProperty(globalThis, 'window', previousWindow);
    else Reflect.deleteProperty(globalThis, 'window');
    playgroundOptions.set({...defaultPlaygroundOptions});
    playgroundView.set('preview');
  }
});

describe('playground view query synchronization', () => {
  test('reads the code view and falls back to the preview', () => {
    assert.equal(readViewFromSearchParams(new URLSearchParams('view=code')), 'code');
    assert.equal(readViewFromSearchParams(new URLSearchParams('view=unknown')), 'preview');
    assert.equal(readViewFromSearchParams(new URLSearchParams()), 'preview');
  });

  test('writes the code view and omits the default preview', () => {
    assert.equal(writeViewToSearchParams(new URLSearchParams(), 'code').get('view'), 'code');
    assert.equal(
      writeViewToSearchParams(new URLSearchParams('view=code'), 'preview').has('view'),
      false,
    );
  });
});

describe('playground open sections query synchronization', () => {
  test('reads known sections in display order and ignores unknown names', () => {
    assert.deepEqual(
      readOpenSectionsFromSearchParams(new URLSearchParams('open=accessibility,unknown,image')),
      ['image', 'accessibility'],
    );
    assert.deepEqual(readOpenSectionsFromSearchParams(new URLSearchParams()), []);
  });

  test('writes sections and removes the parameter when all are closed', () => {
    assert.equal(
      writeOpenSectionsToSearchParams(new URLSearchParams(), ['styling', 'accessibility']).get(
        'open',
      ),
      'styling,accessibility',
    );
    assert.equal(
      writeOpenSectionsToSearchParams(new URLSearchParams('open=image'), []).has('open'),
      false,
    );
  });
});

describe('playground package query synchronization', () => {
  test('round-trips Vue, Solid, and Svelte and rejects unknown packages', () => {
    for (const packageName of ['vue', 'solid', 'svelte'] as const) {
      const options = readQrOptionsFromSearchParams(new URLSearchParams({package: packageName}));
      assert.equal(options.packageName, packageName);
      assert.equal(
        writeQrOptionsToSearchParams(new URLSearchParams(), options, defaultPlaygroundOptions).get(
          'package',
        ),
        packageName,
      );
    }

    const unknown = readQrOptionsFromSearchParams(new URLSearchParams('package=unknown'));
    assert.equal(unknown.packageName, defaultPlaygroundOptions.packageName);
  });
});

describe('playground styling query synchronization', () => {
  test('round-trips shape names and the single finder color', () => {
    const options = readQrOptionsFromSearchParams(
      new URLSearchParams(
        'modules-shape=diagonal-rounded&finder-ring-shape=extra-rounded&finder-center-shape=circle&finder-color=E11D48',
      ),
    );

    assert.equal(options.moduleShape, 'diagonal-rounded');
    assert.equal(options.finderRingShape, 'extra-rounded');
    assert.equal(options.finderCenterShape, 'circle');
    assert.equal(options.finderColor, '#e11d48');

    const params = writeQrOptionsToSearchParams(
      new URLSearchParams(),
      options,
      defaultPlaygroundOptions,
    );
    assert.equal(params.get('modules-shape'), 'diagonal-rounded');
    assert.equal(params.get('finder-ring-shape'), 'extra-rounded');
    assert.equal(params.get('finder-center-shape'), 'circle');
    assert.equal(params.get('finder-color'), 'e11d48');
  });

  test('round-trips alignment shapes, including an explicit square, and the alignment color', () => {
    const options = readQrOptionsFromSearchParams(
      new URLSearchParams(
        'alignment-ring-shape=square&alignment-center-shape=circle&alignment-color=1D4ED8',
      ),
    );

    assert.equal(options.alignmentRingShape, 'square');
    assert.equal(options.alignmentCenterShape, 'circle');
    assert.equal(options.alignmentColor, '#1d4ed8');
    assert.equal(
      typeof createPlaygroundSVGOptions(options, undefined).style?.alignment,
      'function',
    );

    const params = writeQrOptionsToSearchParams(
      new URLSearchParams(),
      options,
      defaultPlaygroundOptions,
    );
    assert.equal(params.get('alignment-ring-shape'), 'square');
    assert.equal(params.get('alignment-center-shape'), 'circle');
    assert.equal(params.get('alignment-color'), '1d4ed8');

    const defaults = writeQrOptionsToSearchParams(params, defaultPlaygroundOptions, undefined);
    assert.equal(defaults.has('alignment-ring-shape'), false);
    assert.equal(defaults.has('alignment-center-shape'), false);
    assert.equal(defaults.has('alignment-color'), false);
  });

  test('ignores unknown shapes and invalid colors', () => {
    const options = readQrOptionsFromSearchParams(
      new URLSearchParams(
        'modules-shape=star&finder-ring-shape=&finder-color=nope&alignment-ring-shape=star&alignment-color=nope',
      ),
    );

    assert.equal(options.moduleShape, undefined);
    assert.equal(options.finderRingShape, undefined);
    assert.equal(options.finderColor, undefined);
    assert.equal(options.alignmentRingShape, undefined);
    assert.equal(options.alignmentColor, undefined);
  });
});
