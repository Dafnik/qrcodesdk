import {mkdtemp, rm, writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {afterEach, beforeEach, expect, test} from 'vite-plus/test';

import {readReportIfExists} from '../src/reports.ts';

let directory: string;
beforeEach(async () => {
  directory = await mkdtemp(path.join(tmpdir(), 'perf-reports-'));
});
afterEach(async () => {
  await rm(directory, {recursive: true, force: true});
});

test('treats only a missing file as a missing report', async () => {
  await expect(readReportIfExists(path.join(directory, 'missing.json'))).resolves.toBeUndefined();
});

test('reads a report', async () => {
  const file = path.join(directory, 'report.json');
  await writeFile(file, '{"kind":"size"}');
  await expect(readReportIfExists(file)).resolves.toEqual({kind: 'size'});
});

test('rejects a corrupt report', async () => {
  const file = path.join(directory, 'report.json');
  await writeFile(file, '{"kind":');
  await expect(readReportIfExists(file)).rejects.toThrow('is not valid JSON');
});
