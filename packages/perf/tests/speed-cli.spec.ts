import {beforeEach, expect, test, vi} from 'vite-plus/test';

import type {SpeedReport} from '../src/report-types.ts';
import {type SpeedDependencies, main, parseOptions} from '../src/speed/cli.ts';
import type {Runner} from '../src/speed/runners.ts';

const run = vi.fn<Runner['run']>();
const writeReport = vi.fn<SpeedDependencies['writeReport']>();
const dependencies: SpeedDependencies = {
  groups: ['matrix'],
  bundleGroup: async () => ({ok: true, directory: 'bundle', entry: 'entry.js'}),
  createRunner: (target) => ({
    target,
    list: async () => [{id: 'matrix/test', title: 'Test', features: ['matrix']}],
    run,
    close: async () => {},
  }),
  readReport: async (): Promise<SpeedReport | undefined> => undefined,
  writeReport,
};

beforeEach(() => {
  vi.clearAllMocks();
  run.mockResolvedValue({samples: [100, 101, 102], batch: 1});
});

test.each(['0', '-1', 'NaN', '1.5', 'Infinity'])('rejects invalid round count %s', (rounds) => {
  expect(() => parseOptions(['--target=node', `--rounds=${rounds}`])).toThrow('--rounds');
});

test('requires a target', () => {
  expect(() => parseOptions([])).toThrow('--target');
});

test.each(['--against=main', '--only=matrix/', '--quick'])(
  'rejects --update-baseline with %s',
  (flag) => {
    expect(() => parseOptions(['--target=node', '--update-baseline', flag])).toThrow(
      '--update-baseline',
    );
  },
);

test('preserves the baseline when a workload fails, but writes local diagnostics', async () => {
  run.mockRejectedValue(new Error('workload failed'));
  await expect(
    main(parseOptions(['--target=node', '--update-baseline']), dependencies),
  ).rejects.toThrow('every workload must succeed');
  expect(writeReport).toHaveBeenCalledTimes(1);
  expect(writeReport.mock.calls[0]![0]).toMatch(/reports\/speed.json$/);
});

test('promotes successful measurements to the baseline', async () => {
  await main(parseOptions(['--target=node', '--update-baseline']), dependencies);
  expect(writeReport).toHaveBeenCalledTimes(2);
  expect(writeReport.mock.calls[1]![0]).toMatch(/baseline\/speed.json$/);
  expect(writeReport.mock.calls[1]![1].runs[0]!.workloads[0]!.stats).toBeDefined();
});
