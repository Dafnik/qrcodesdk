/**
 * Measures the speed workloads in Node.js or Chromium and writes `reports/speed.json`.
 *
 *   node src/speed/cli.ts --target=node
 *   node src/speed/cli.ts --target=browser
 *   node src/speed/cli.ts --target=node --against=main      Interleaves a build of `main`
 *   node src/speed/cli.ts --target=node --only=matrix/,svg/  Workload id prefixes
 *   node src/speed/cli.ts --target=node --quick             Shorter sampling, for smoke runs
 *   node src/speed/cli.ts --target=node --update-baseline   Also writes `baseline/speed.json`
 */
import {mkdir, writeFile} from 'node:fs/promises';
import path from 'node:path';
import process from 'node:process';
import {parseArgs} from 'node:util';

import {shortSha} from '../commit.ts';
import {featureInfos, getCommit, getEnvironment, sameEnvironment} from '../environment.ts';
import {formatDuration, formatPercent, printTable, stringifyReport} from '../format.ts';
import {BASELINE_ROOT, REPORTS_ROOT, WORKSPACE_ROOT} from '../paths.ts';
import type {
  SpeedReport,
  SpeedRun,
  SpeedStatistics,
  SpeedTarget,
  SpeedWorkloadResult,
} from '../report-types.ts';
import {readReportIfExists} from '../reports.ts';
import {prepareAgainst} from './against.ts';
import {type GroupBundle, type Variant, bundleGroup} from './bundle.ts';
import {type Runner, type WorkloadInfo, createBrowserRunner, createNodeRunner} from './runners.ts';
import {DEFAULT_SAMPLER_OPTIONS, QUICK_SAMPLER_OPTIONS, type SamplerOptions} from './sampler.ts';
import {compare, summarize} from './statistics.ts';
import {WORKLOAD_GROUPS, WORKLOAD_GROUP_TITLES, type WorkloadGroupId} from './workloads/index.ts';

export type SpeedOptions = {
  readonly target: SpeedTarget;
  readonly against?: string;
  /** Workload id prefixes. */
  readonly only?: readonly string[];
  readonly sampler: SamplerOptions;
  readonly rounds: number;
  readonly updateBaseline: boolean;
};

/** Parses and validates the command line before any work starts. */
export function parseOptions(argv: readonly string[]): SpeedOptions {
  const {values} = parseArgs({
    args: [...argv],
    options: {
      target: {type: 'string'},
      against: {type: 'string'},
      only: {type: 'string'},
      quick: {type: 'boolean', default: false},
      rounds: {type: 'string'},
      'update-baseline': {type: 'boolean', default: false},
    },
  });

  const target = values.target;
  if (target !== 'node' && target !== 'browser') {
    throw new Error('Pass --target=node or --target=browser');
  }
  if (values['update-baseline'] && (values.against || values.only || values.quick)) {
    throw new Error('--update-baseline needs a full run without --against, --only, or --quick');
  }
  // Alternating builds over several rounds spreads drift, such as thermal throttling, over both.
  const rounds = Number(values.rounds ?? (values.against ? 3 : 1));
  if (!Number.isSafeInteger(rounds) || rounds < 1) {
    throw new Error('--rounds must be a positive safe integer');
  }
  return {
    target,
    ...(values.against ? {against: values.against} : {}),
    ...(values.only ? {only: values.only.split(',')} : {}),
    sampler: values.quick ? QUICK_SAMPLER_OPTIONS : DEFAULT_SAMPLER_OPTIONS,
    rounds,
    updateBaseline: values['update-baseline'],
  };
}

/** The side effects of a run, replaceable in tests. */
export type SpeedDependencies = {
  readonly groups: readonly WorkloadGroupId[];
  readonly bundleGroup: typeof bundleGroup;
  readonly createRunner: (target: SpeedTarget) => Runner | Promise<Runner>;
  readonly readReport: (file: string) => Promise<SpeedReport | undefined>;
  readonly writeReport: (file: string, report: SpeedReport) => Promise<void>;
};

const defaultDependencies: SpeedDependencies = {
  groups: WORKLOAD_GROUPS,
  bundleGroup,
  createRunner: (target) => (target === 'node' ? createNodeRunner() : createBrowserRunner()),
  readReport: (file) => readReportIfExists<SpeedReport>(file),
  async writeReport(file, report) {
    await mkdir(path.dirname(file), {recursive: true});
    await writeFile(file, stringifyReport(report));
  },
};

const REPORT_FILE = path.join(REPORTS_ROOT, 'speed.json');
const BASELINE_FILE = path.join(BASELINE_ROOT, 'speed.json');

/**
 * Replaces the run of the same target. A partial run with `--only` replaces just its workloads
 * when the earlier run is from the same environment and comparison.
 */
function mergeRun(report: SpeedReport | undefined, run: SpeedRun, partial = false): SpeedReport {
  const previous = report?.runs.find((item) => item.target === run.target);
  if (
    partial &&
    previous &&
    sameEnvironment(previous.environment, run.environment) &&
    previous.against?.commit === run.against?.commit
  ) {
    const replaced = new Map(run.workloads.map((item) => [item.id, item]));
    const kept = previous.workloads.filter((item) => !replaced.has(item.id));
    run = {...run, workloads: [...kept, ...run.workloads]};
  }
  return {
    schemaVersion: 1,
    kind: 'speed',
    generatedAt: new Date().toISOString(),
    commit: getCommit(),
    features: featureInfos(),
    groups: Object.entries(WORKLOAD_GROUP_TITLES).map(([id, title]) => ({id, title})),
    runs: [...(report?.runs.filter((item) => item.target !== run.target) ?? []), run].sort((a, b) =>
      a.target.localeCompare(b.target),
    ),
  };
}

/** Measures every selected workload, writes `reports/speed.json`, and optionally the baseline. */
export async function main(
  options: SpeedOptions,
  dependencies: SpeedDependencies = defaultDependencies,
): Promise<void> {
  const {target, only, rounds} = options;
  const {groups} = dependencies;
  const variants: Variant[] = [{name: 'current', root: WORKSPACE_ROOT}];
  let against: {ref: string; commit: string} | undefined;
  if (options.against) {
    const prepared = await prepareAgainst(options.against);
    variants.push({name: 'against', root: prepared.root});
    against = {ref: options.against, commit: shortSha(prepared.commit)};
  }

  const started = performance.now();
  console.log(`Bundling ${groups.length} workload groups for ${target}…`);
  const bundles = new Map<string, GroupBundle>();
  for (const variant of variants) {
    for (const group of groups) {
      const bundle = await dependencies.bundleGroup(group, target, variant);
      if (!bundle.ok && variant.name === 'current') throw new Error(`${group}: ${bundle.error}`);
      if (!bundle.ok)
        console.log(`! ${group} is not available in ${options.against}: ${bundle.error}`);
      bundles.set(`${variant.name}:${group}`, bundle);
    }
  }

  const runner = await dependencies.createRunner(target);
  const environment = getEnvironment(runner.version);
  const baselineReport = against ? undefined : await dependencies.readReport(BASELINE_FILE);
  const baselineRun = baselineReport?.runs.find((run) => run.target === target);
  const baselineComparable = baselineRun
    ? sameEnvironment(baselineRun.environment, environment)
    : false;
  const baselineById = new Map(
    baselineComparable ? baselineRun!.workloads.map((item) => [item.id, item]) : [],
  );
  if (baselineRun && !baselineComparable) {
    console.log(
      `The baseline was measured on ${baselineRun.environment.cpu} (${baselineRun.environment.node}${baselineRun.environment.chromium ? `, Chromium ${baselineRun.environment.chromium}` : ''}). ` +
        'Deltas are hidden. Use --against=<git ref> to compare on this machine.',
    );
  }

  type Planned = {group: WorkloadGroupId; info: WorkloadInfo};
  const planned: Planned[] = [];
  for (const group of groups) {
    const bundle = bundles.get(`current:${group}`)!;
    if (!bundle.ok) continue;
    for (const info of await runner.list(bundle.entry)) {
      if (info.targets && !info.targets.includes(target)) continue;
      if (only && !only.some((prefix) => info.id.startsWith(prefix))) continue;
      planned.push({group, info});
    }
  }
  console.log(
    `Measuring ${planned.length} workloads, ${rounds} round${rounds === 1 ? '' : 's'} each…`,
  );

  const results: SpeedWorkloadResult[] = [];
  const rows: string[][] = [];
  for (const [index, {group, info}] of planned.entries()) {
    const samples: Record<Variant['name'], number[]> = {current: [], against: []};
    const batches: Record<Variant['name'], number> = {current: 0, against: 0};
    let error: string | undefined;
    let againstError: string | undefined;
    for (let round = 0; round < rounds; round++) {
      const order = round % 2 === 0 ? variants : [...variants].reverse();
      for (const variant of order) {
        const bundle = bundles.get(`${variant.name}:${group}`)!;
        if (!bundle.ok) {
          againstError = bundle.error;
          continue;
        }
        try {
          const result = await runner.run(bundle.entry, info.id, options.sampler);
          samples[variant.name].push(...result.samples);
          batches[variant.name] ||= result.batch;
        } catch (caught) {
          const message = caught instanceof Error ? caught.message.split('\n')[0]! : String(caught);
          if (variant.name === 'current') error = message;
          else againstError = message;
        }
      }
    }
    const stats = samples.current.length ? summarize(samples.current, batches.current) : undefined;
    const againstStats: SpeedStatistics | undefined = samples.against.length
      ? summarize(samples.against, batches.against)
      : undefined;
    results.push({
      id: info.id,
      title: info.title,
      group,
      features: info.features,
      target,
      ...(stats ? {stats} : {}),
      ...(againstStats ? {against: againstStats} : {}),
      ...(error
        ? {error}
        : againstError && against
          ? {error: `${against.ref}: ${againstError}`}
          : {}),
    });
    const reference = againstStats ?? baselineById.get(info.id)?.stats;
    const comparison = stats && reference ? compare(stats, reference) : undefined;
    const row = [
      info.id,
      stats ? formatDuration(stats.median) : 'error',
      stats ? `±${stats.rme.toFixed(1)}%` : '',
      stats ? Math.round(stats.hz).toLocaleString('en-US') : '',
      comparison
        ? `${formatPercent(comparison.ratio)}${comparison.change === 'slower' ? ' ▲ slower' : comparison.change === 'faster' ? ' ▼ faster' : ''}`
        : '',
    ];
    rows.push(row);
    console.log(
      `[${index + 1}/${planned.length}] ${row.filter(Boolean).join('  ')}${error ? `  ${error}` : ''}`,
    );
  }
  await runner.close();

  console.log('');
  printTable(
    ['Workload', 'Median', 'RME', 'ops/s', against ? `vs ${against.ref}` : 'vs baseline'],
    rows,
  );

  const run: SpeedRun = {target, environment, workloads: results, ...(against ? {against} : {})};
  await dependencies.writeReport(
    REPORT_FILE,
    mergeRun(await dependencies.readReport(REPORT_FILE), run, only !== undefined),
  );
  console.log(
    `Wrote ${path.relative(process.cwd(), REPORT_FILE)} in ${((performance.now() - started) / 1000).toFixed(0)} s`,
  );

  if (options.updateBaseline) {
    if (!results.length || results.some((result) => result.error || !result.stats)) {
      throw new Error('Cannot update the speed baseline: every workload must succeed.');
    }
    await dependencies.writeReport(BASELINE_FILE, mergeRun(baselineReport, run));
    console.log(`Updated the ${target} run in ${path.relative(process.cwd(), BASELINE_FILE)}`);
  }
  if (results.some((result) => result.error && !result.stats)) process.exitCode = 1;
}

if (import.meta.main) await main(parseOptions(process.argv.slice(2)));
