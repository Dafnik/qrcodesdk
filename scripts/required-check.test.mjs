// @ts-check
import assert from 'node:assert/strict';
import {test} from 'node:test';

import {
  describeRequiredCheck,
  evaluateRun,
  readRequiredCheck,
  selectRun,
} from './required-check.mjs';

const commit = 'a'.repeat(40);
const url = 'https://github.com/test/test/actions/runs/42';

/**
 * @param {Partial<import('./required-check.mjs').WorkflowRun>} [overrides]
 * @returns {import('./required-check.mjs').WorkflowRun}
 */
const run = (overrides) => ({
  id: 42,
  event: 'push',
  head_branch: 'main',
  head_sha: commit,
  status: 'completed',
  conclusion: 'success',
  run_attempt: 1,
  run_started_at: '2026-01-01T10:00:00Z',
  html_url: url,
  ...overrides,
});

/**
 * @param {string | null} conclusion
 * @param {string} [status]
 */
const required = (conclusion, status = 'completed') => ({
  name: 'required',
  status,
  conclusion,
  run_attempt: 1,
});
const build = {...required('success'), name: 'Build'};

test('ignores pull request runs, other branches and other commits', () => {
  assert.equal(
    selectRun(
      [
        run({event: 'pull_request'}),
        run({head_branch: 'develop'}),
        run({head_sha: 'b'.repeat(40)}),
      ],
      commit,
    ),
    undefined,
  );
});

test('uses the run that started last, including a rerun of an older run', () => {
  const rerun = run({id: 1, run_started_at: '2026-01-01T12:00:00Z'});
  const later = run({id: 2, run_started_at: '2026-01-01T11:00:00Z'});
  assert.equal(selectRun([later, rerun], commit), rerun);
  assert.equal(selectRun([rerun, later], commit), rerun);
});

for (const {name, workflowRun, jobs, state} of [
  {name: 'success', workflowRun: run(), jobs: [build, required('success')], state: 'success'},
  {
    name: 'success while the docs still deploy',
    workflowRun: run({status: 'in_progress', conclusion: null}),
    jobs: [required('success')],
    state: 'success',
  },
  {
    name: 'success although the docs deploy failed',
    workflowRun: run({conclusion: 'failure'}),
    jobs: [required('success')],
    state: 'success',
  },
  {
    name: 'failure',
    workflowRun: run({conclusion: 'failure'}),
    jobs: [required('failure')],
    state: 'failed',
  },
  {
    name: 'skipped',
    workflowRun: run(),
    jobs: [required('skipped')],
    state: 'failed',
  },
  {
    name: 'cancelled run whose required job failed',
    workflowRun: run({conclusion: 'cancelled'}),
    jobs: [required('failure')],
    state: 'cancelled',
  },
  {
    name: 'cancelled before the required job started',
    workflowRun: run({conclusion: 'cancelled'}),
    jobs: [build],
    state: 'cancelled',
  },
  {
    name: 'other jobs still running',
    workflowRun: run({status: 'in_progress', conclusion: null}),
    jobs: [build],
    state: 'running',
  },
  {
    name: 'required job queued',
    workflowRun: run({status: 'in_progress', conclusion: null}),
    jobs: [required(null, 'queued')],
    state: 'running',
  },
  {
    name: 'result of an earlier attempt during a rerun',
    workflowRun: run({status: 'in_progress', conclusion: null, run_attempt: 2}),
    jobs: [required('success')],
    state: 'running',
  },
  {
    name: 'completed run without a required job',
    workflowRun: run(),
    jobs: [build, {...build, name: 'other / required'}],
    state: 'missing',
  },
  {name: 'no run', workflowRun: undefined, jobs: [], state: 'missing'},
]) {
  test(`evaluates ${name}`, () => assert.equal(evaluateRun(workflowRun, jobs), state));
}

test('reads the latest attempt of the selected run, across pages', async () => {
  /** @type {string[]} */
  const endpoints = [];
  const check = await readRequiredCheck(commit, async (endpoint) => {
    endpoints.push(endpoint);
    return endpoint.includes('/workflows/')
      ? [{workflow_runs: [run({id: 7, event: 'pull_request'})]}, {workflow_runs: [run()]}]
      : [{jobs: [build]}, {jobs: [required('success')]}];
  });
  assert.equal(check.state, 'success');
  assert.equal(check.run?.id, 42);
  assert.match(endpoints[0] ?? '', new RegExp(`/workflows/dev\\.yml/runs\\?head_sha=${commit}&`));
  assert.match(endpoints[1] ?? '', /\/runs\/42\/jobs\?filter=latest&/);
});

test('reports a commit without a run and does not look for jobs', async () => {
  const check = await readRequiredCheck(commit, async (endpoint) => {
    assert.match(endpoint, /\/workflows\//);
    return [{workflow_runs: []}];
  });
  assert.equal(check.state, 'missing');
});

test('passes API errors on instead of treating them as a result', async () => {
  await assert.rejects(
    readRequiredCheck(commit, async () => {
      throw new Error('HTTP 500');
    }),
    /HTTP 500/,
  );
});

for (const {state, advice} of /** @type {const} */ ([
  {state: 'failed', advice: 'gh run rerun 42 --failed'},
  {state: 'cancelled', advice: 'gh run rerun 42'},
  {state: 'running', advice: 'gh run watch 42'},
  {state: 'missing', advice: 'gh run rerun 42'},
])) {
  test(`the ${state} message names the commit, the run and the next step`, () => {
    const message = describeRequiredCheck({commit, state, run: run()});
    for (const part of [commit, url, advice]) assert.ok(message.includes(part), message);
  });
}

test('the message for a commit without a run explains why there may be none', () => {
  const message = describeRequiredCheck({commit, state: 'missing'});
  for (const part of [commit, '[skip ci]', 'has a run']) assert.ok(message.includes(part), message);
});
