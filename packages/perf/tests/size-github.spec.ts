import {Buffer} from 'node:buffer';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {mkdtemp, readFile, rm, writeFile} from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import process from 'node:process';
import {afterEach, expect, test, vi} from 'vite-plus/test';

import baseline from '../baseline/size.json';
import {
  COMMENT_MARKER,
  commitSizeBaseline,
  prepareSizeComment,
  publishSizeReport,
} from '../src/size/github.ts';

const repository = {owner: 'test', repo: 'test'};
const source = 'a'.repeat(40);
const head = 'b'.repeat(40);
const pull = {
  number: 7,
  state: 'open',
  head: {sha: head, ref: 'feature', repo: {id: 99}},
};
const run = {
  id: 42,
  run_attempt: 1,
  event: 'pull_request',
  head_branch: 'feature',
  head_sha: head,
  head_repository: {id: 99},
  pull_requests: [{number: 7}],
  conclusion: 'success',
  path: '.github/workflows/size.yml@refs/pull/7/merge',
};
const artifact = {id: 5, name: 'size-report', expired: false, size_in_bytes: 100};

function api(overrides: Record<string, unknown> = {}) {
  const responses: Record<string, unknown> = {
    'GET /repos/{owner}/{repo}/commits/main': {sha: source},
    'GET /repos/{owner}/{repo}/contents/{path}': {sha: 'existing-file-sha', content: ''},
    'GET /repos/{owner}/{repo}/pulls/{pull_number}': pull,
    'GET /repos/{owner}/{repo}/pulls': [pull],
    'GET /repos/{owner}/{repo}/issues/{issue_number}/comments': [],
    'GET /repos/{owner}/{repo}/actions/runs/{run_id}': {status: 'in_progress'},
    'GET /repos/{owner}/{repo}/actions/runs/{run_id}/artifacts': {artifacts: [artifact]},
    ...overrides,
  };
  const request = vi.fn(async (route: string, parameters: Record<string, unknown>) => {
    void parameters;
    return {data: responses[route]};
  });
  return {request: request as typeof request & Parameters<typeof prepareSizeComment>[0]['request']};
}

const directories: string[] = [];
afterEach(async () => {
  await Promise.all(directories.splice(0).map((directory) => rm(directory, {recursive: true})));
});
async function directory() {
  const result = await mkdtemp(path.join(os.tmpdir(), 'size-ci-'));
  directories.push(result);
  return result;
}

async function reports() {
  const root = await directory();
  const baselineFile = path.join(root, 'baseline.json');
  const reportFile = path.join(root, 'report.json');
  await writeFile(baselineFile, JSON.stringify({...baseline, commit: source.slice(0, 12)}));
  await writeFile(reportFile, JSON.stringify({...baseline, commit: head.slice(0, 12)}));
  return {baselineFile, reportFile};
}

test('trusted helpers import directly in Node without a build or third-party imports', () => {
  const module = new URL('../src/size/github.ts', import.meta.url).href;
  expect(
    execFileSync(
      process.execPath,
      ['--input-type=module', '--eval', `await import(${JSON.stringify(module)})`],
      {encoding: 'utf8'},
    ),
  ).toBe('');
});

test('selects only the expected report from the completed PR run', async () => {
  const github = api();
  expect(await prepareSizeComment(github, repository, run, 'completed')).toEqual({
    pr: 7,
    artifact: 5,
  });
  expect(github.request).toHaveBeenCalledWith(
    'GET /repos/{owner}/{repo}/actions/runs/{run_id}/artifacts',
    expect.objectContaining({run_id: 42, name: 'size-report'}),
  );
});

test('associates fork runs with empty PR arrays through current API repository, branch and SHA', async () => {
  const github = api({
    'GET /repos/{owner}/{repo}/pulls': [
      pull,
      {...pull, number: 8, head: {...pull.head, repo: {id: 100}}},
    ],
  });
  expect(
    await prepareSizeComment(github, repository, {...run, pull_requests: []}, 'completed'),
  ).toEqual({pr: 7, artifact: 5});
});

test('does not guess when fork run association is ambiguous', async () => {
  const github = api({'GET /repos/{owner}/{repo}/pulls': [pull, {...pull, number: 8}]});
  await expect(
    prepareSizeComment(github, repository, {...run, pull_requests: []}, 'completed'),
  ).rejects.toThrow('unambiguously');
});

test.each([
  {...pull, state: 'closed'},
  {...pull, head: {...pull.head, sha: 'c'.repeat(40)}},
  {...pull, head: {...pull.head, repo: {id: 100}}},
  {...pull, head: {...pull.head, ref: 'other'}},
])('ignores stale, closed or unrelated PRs: %j', async (current) => {
  const github = api({'GET /repos/{owner}/{repo}/pulls/{pull_number}': current});
  expect(await prepareSizeComment(github, repository, run, 'completed')).toBeUndefined();
  expect(github.request.mock.calls.some(([route]) => route.includes('artifacts'))).toBe(false);
});

test.each([
  {...run, event: 'push'},
  {...run, event: 'workflow_dispatch'},
  {...run, conclusion: 'cancelled'},
  {...run, path: '.github/workflows/unrelated.yml'},
])('ignores unrelated and cancelled workflow runs: %j', async (other) => {
  const github = api();
  expect(await prepareSizeComment(github, repository, other, 'completed')).toBeUndefined();
  expect(github.request).not.toHaveBeenCalled();
});

test.each([
  {artifacts: []},
  {artifacts: [{...artifact, expired: true}]},
  {artifacts: [{...artifact, size_in_bytes: 21 * 1024 * 1024}]},
  {artifacts: [{...artifact, name: 'unrelated'}]},
  {artifacts: [artifact, {...artifact, id: 6}]},
])(
  'does not download missing, oversized, expired or ambiguous artifacts: %j',
  async ({artifacts}) => {
    const github = api({'GET /repos/{owner}/{repo}/actions/runs/{run_id}/artifacts': {artifacts}});
    expect(await prepareSizeComment(github, repository, run, 'completed')).toEqual({pr: 7});
  },
);

test('updates only its own bot comment when marking previous results outdated', async () => {
  const github = api({
    'GET /repos/{owner}/{repo}/issues/{issue_number}/comments': [
      {id: 1, body: COMMENT_MARKER, user: {login: 'someone'}},
      {id: 2, body: COMMENT_MARKER, user: {login: 'github-actions[bot]'}},
    ],
  });
  await prepareSizeComment(github, repository, run, 'requested');
  expect(github.request).toHaveBeenCalledWith(
    'PATCH /repos/{owner}/{repo}/issues/comments/{comment_id}',
    expect.objectContaining({comment_id: 2, body: expect.stringContaining('outdated')}),
  );
});

test('delayed requested events do not replace completed results', async () => {
  const github = api({'GET /repos/{owner}/{repo}/actions/runs/{run_id}': {status: 'completed'}});
  await prepareSizeComment(github, repository, run, 'requested');
  expect(github.request.mock.calls.some(([route]) => route.startsWith('POST'))).toBe(false);
});

test('compares against the trusted committed file and includes its source date', async () => {
  const {baselineFile, reportFile} = await reports();
  const after = structuredClone(baseline);
  after.scenarios[0]!.vite.total.gzip += 100_000;
  await writeFile(reportFile, JSON.stringify({...after, baseline: after}));
  const github = api();
  await publishSizeReport(github, repository, run, 7, reportFile, baselineFile);
  expect(github.request).toHaveBeenCalledWith(
    'POST /repos/{owner}/{repo}/issues/{issue_number}/comments',
    expect.objectContaining({body: expect.stringContaining('+100,000 B')}),
  );
  const call = github.request.mock.calls.find(([route]) => route.startsWith('POST'))!;
  expect(call[1]['body']).toContain(`Baseline source \`${source.slice(0, 12)}\``);
  expect(call[1]['body']).toContain(baseline.generatedAt);
});

test('reports build or missing baseline failures explicitly', async () => {
  const github = api();
  await publishSizeReport(
    github,
    repository,
    {...run, conclusion: 'failure'},
    7,
    '/missing',
    '/missing',
  );
  expect(github.request).toHaveBeenCalledWith(
    'POST /repos/{owner}/{repo}/issues/{issue_number}/comments',
    expect.objectContaining({body: expect.stringContaining('could not complete')}),
  );
});

test('cannot publish a run to a different PR', async () => {
  const github = api();
  await publishSizeReport(github, repository, run, 8, '/missing', '/missing');
  expect(github.request.mock.calls.some(([route]) => route.startsWith('POST'))).toBe(false);
});

test.each(['<!-- size-run:43:1:complete -->', '<!-- size-run:42:2:complete -->'])(
  'old runs and attempts cannot replace newer comments: %s',
  async (stamp) => {
    const github = api({
      'GET /repos/{owner}/{repo}/issues/{issue_number}/comments': [
        {id: 2, body: `${COMMENT_MARKER}\n${stamp}`, user: {login: 'github-actions[bot]'}},
      ],
    });
    await publishSizeReport(github, repository, run, 7, '/missing', '/missing');
    expect(github.request.mock.calls.some(([route]) => route.startsWith('PATCH'))).toBe(false);
  },
);

test('daily writer commits only the fixed baseline path with a file SHA guard', async () => {
  const {baselineFile} = await reports();
  const github = api();
  await commitSizeBaseline(github, repository, baselineFile, source);
  expect(github.request).toHaveBeenCalledWith('PUT /repos/{owner}/{repo}/contents/{path}', {
    ...repository,
    path: 'packages/perf/baseline/size.json',
    branch: 'main',
    sha: 'existing-file-sha',
    message: 'chore: update size baseline [skip ci]',
    content: Buffer.from(await readFile(baselineFile, 'utf8')).toString('base64'),
  });
});

/** A repository whose `main` and baseline change with every accepted PUT, like GitHub's. */
function baselineApi(committed: string, failures: ((commit: () => void) => void)[] = []) {
  const state = {main: source, content: committed, commits: 0, afterMainRead: () => {}};
  const blob = (content: string) =>
    createHash('sha1')
      .update(`blob ${Buffer.byteLength(content)}\0${content}`)
      .digest('hex');
  const request = vi.fn(async (route: string, parameters: Record<string, unknown>) => {
    if (route === 'GET /repos/{owner}/{repo}/commits/main') {
      const data = {sha: state.main};
      state.afterMainRead();
      return {data};
    }
    if (route === 'GET /repos/{owner}/{repo}/contents/{path}') {
      const content = parameters['ref'] === source ? committed : state.content;
      return {data: {sha: blob(content), content: Buffer.from(content).toString('base64')}};
    }
    const commit = () => {
      if (parameters['sha'] !== blob(state.content)) throw apiError(409);
      state.content = Buffer.from(String(parameters['content']), 'base64').toString('utf8');
      state.main = 'd'.repeat(40);
      state.commits++;
    };
    const failure = failures.shift();
    if (failure) failure(commit);
    else commit();
    return {data: undefined};
  });
  return {state, request: request as typeof request & ReturnType<typeof api>['request']};
}

function apiError(status: number) {
  return Object.assign(new Error(`HTTP ${status}`), {status});
}

async function changedReport() {
  const {baselineFile: reportFile} = await reports();
  const report = structuredClone(baseline);
  report.scenarios[0]!.vite.total.gzip += 1;
  const content = JSON.stringify({...report, commit: source.slice(0, 12)});
  await writeFile(reportFile, content);
  return {reportFile, content};
}

test('daily writer keeps the baseline when only its commit, date and machine changed', async () => {
  const {reportFile} = await changedReport();
  const report = JSON.parse(await readFile(reportFile, 'utf8')) as typeof baseline;
  const github = baselineApi(
    JSON.stringify({
      ...report,
      commit: 'c'.repeat(12),
      generatedAt: '2026-01-01T00:00:00.000Z',
      environment: {...report.environment, cpu: 'Another CPU'},
    }),
  );
  await commitSizeBaseline(github, repository, reportFile, source);
  expect(github.state.commits).toBe(0);
});

test.each([
  ['a size', (report: typeof baseline) => void (report.packages[0]!.packed += 1)],
  ['a tool version', (report: typeof baseline) => void (report.tools.vite = '0.0.0')],
])('daily writer commits when %s changed', async (_, change) => {
  const {reportFile, content} = await changedReport();
  const previous = JSON.parse(content) as typeof baseline;
  change(previous);
  const github = baselineApi(JSON.stringify(previous));
  await commitSizeBaseline(github, repository, reportFile, source);
  expect(github.state).toMatchObject({commits: 1, content});
});

test('daily writer replaces an invalid baseline', async () => {
  const {reportFile, content} = await changedReport();
  const github = baselineApi('not JSON');
  await commitSizeBaseline(github, repository, reportFile, source);
  expect(github.state).toMatchObject({commits: 1, content});
});

test.each([500, 503, 429, 409])('daily writer retries after HTTP %i', async (status) => {
  const {reportFile, content} = await changedReport();
  const fail = () => {
    throw apiError(status);
  };
  const github = baselineApi(JSON.stringify(baseline), [fail, fail]);
  const wait = vi.fn(async () => undefined);
  await commitSizeBaseline(github, repository, reportFile, source, wait);
  expect(wait.mock.calls).toEqual([[5_000], [20_000]]);
  expect(github.state).toMatchObject({commits: 1, content});
});

test('daily writer does not commit again when GitHub saved the file but reported an error', async () => {
  const {reportFile, content} = await changedReport();
  const github = baselineApi(JSON.stringify(baseline), [
    (commit) => {
      commit();
      throw apiError(500);
    },
  ]);
  await commitSizeBaseline(github, repository, reportFile, source, async () => undefined);
  expect(github.state).toMatchObject({commits: 1, content});
  expect(github.request.mock.calls.filter(([route]) => route.startsWith('PUT'))).toHaveLength(1);
});

test('daily writer does not overwrite a baseline that was committed before the retry', async () => {
  const {reportFile} = await changedReport();
  const newer = JSON.stringify({...baseline, commit: 'e'.repeat(12)});
  const github = baselineApi(JSON.stringify(baseline), [
    () => {
      github.state.main = 'e'.repeat(40);
      github.state.content = newer;
      throw apiError(500);
    },
  ]);
  await expect(
    commitSizeBaseline(github, repository, reportFile, source, async () => undefined),
  ).rejects.toThrow('Main changed');
  expect(github.state).toMatchObject({commits: 0, content: newer});
});

test('daily writer does not overwrite a baseline committed right after main was read', async () => {
  const {reportFile} = await changedReport();
  const newer = JSON.stringify({...baseline, commit: 'e'.repeat(12)});
  const github = baselineApi(JSON.stringify(baseline));
  github.state.afterMainRead = () => {
    github.state.main = 'e'.repeat(40);
    github.state.content = newer;
  };
  await expect(
    commitSizeBaseline(github, repository, reportFile, source, async () => undefined),
  ).rejects.toThrow('Main changed');
  expect(github.state).toMatchObject({commits: 0, content: newer});
});

test('daily writer gives up after three retries', async () => {
  const {reportFile} = await changedReport();
  const fail = () => {
    throw apiError(502);
  };
  const github = baselineApi(JSON.stringify(baseline), [fail, fail, fail, fail, fail]);
  const wait = vi.fn(async () => undefined);
  await expect(commitSizeBaseline(github, repository, reportFile, source, wait)).rejects.toThrow(
    'HTTP 502',
  );
  expect(wait).toHaveBeenCalledTimes(3);
  expect(github.state.commits).toBe(0);
});

test.each([401, 403, 404, 422])('daily writer does not retry HTTP %i', async (status) => {
  const {reportFile} = await changedReport();
  const github = baselineApi(JSON.stringify(baseline), [
    () => {
      throw apiError(status);
    },
  ]);
  const wait = vi.fn(async () => undefined);
  await expect(commitSizeBaseline(github, repository, reportFile, source, wait)).rejects.toThrow(
    `HTTP ${status}`,
  );
  expect(wait).not.toHaveBeenCalled();
});

test('daily writer refuses a report from another commit or dirty checkout', async () => {
  const {baselineFile} = await reports();
  const github = api();
  await expect(commitSizeBaseline(github, repository, baselineFile, head)).rejects.toThrow(
    'mismatch',
  );
  await writeFile(
    baselineFile,
    JSON.stringify({...baseline, commit: `${source.slice(0, 12)}-dirty`}),
  );
  await expect(commitSizeBaseline(github, repository, baselineFile, source)).rejects.toThrow(
    'mismatch',
  );
  expect(github.request).not.toHaveBeenCalled();
});

test('daily writer refuses to update when main has moved during measurement', async () => {
  const {baselineFile} = await reports();
  const github = api({'GET /repos/{owner}/{repo}/commits/main': {sha: head}});
  await expect(commitSizeBaseline(github, repository, baselineFile, source)).rejects.toThrow(
    'Main changed',
  );
  expect(github.request.mock.calls.some(([route]) => route.startsWith('PUT'))).toBe(false);
});
