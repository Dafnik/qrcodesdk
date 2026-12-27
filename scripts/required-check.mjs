// @ts-check
/**
 * Release gate: tells whether the `required` job of the Development workflow succeeded for a commit.
 *
 * `release:push` imports this module. The release workflow runs it directly for the checked-out
 * commit, before packages are installed, so it must not import third-party packages:
 *
 *   node scripts/required-check.mjs
 */
import {execFile as execFileCallback} from 'node:child_process';
import process from 'node:process';
import {promisify} from 'node:util';

const execFile = promisify(execFileCallback);

const WORKFLOW = 'dev.yml';
const JOB = 'required';
const BRANCH = 'main';

/**
 * @typedef {{
 *   id: number;
 *   event: string;
 *   head_branch: string | null;
 *   head_sha: string;
 *   status: string | null;
 *   conclusion: string | null;
 *   run_attempt: number;
 *   run_started_at: string;
 *   html_url: string;
 * }} WorkflowRun
 * @typedef {{
 *   name: string;
 *   status: string;
 *   conclusion: string | null;
 *   run_attempt: number;
 * }} WorkflowJob
 * @typedef {'success' | 'failed' | 'cancelled' | 'running' | 'missing'} RequiredState
 * @typedef {{commit: string; state: RequiredState; run?: WorkflowRun | undefined}} RequiredCheck
 * @typedef {(endpoint: string) => Promise<unknown[]>} ReadPages Returns every page of an endpoint.
 */

/**
 * Selects the latest push run on `main`. Pull request runs test another merge result, and a rerun
 * of an older run is newer than a run that started in between.
 *
 * @param {readonly WorkflowRun[]} runs
 * @param {string} commit
 */
export function selectRun(runs, commit) {
  return runs
    .filter((run) => run.event === 'push' && run.head_branch === BRANCH && run.head_sha === commit)
    .sort((a, b) => Date.parse(b.run_started_at) - Date.parse(a.run_started_at) || b.id - a.id)[0];
}

/**
 * @param {WorkflowRun | undefined} run
 * @param {readonly WorkflowJob[]} jobs Jobs of the run's latest attempt.
 * @returns {RequiredState}
 */
export function evaluateRun(run, jobs) {
  if (!run) return 'missing';
  const job = jobs.find(({name}) => name === JOB);
  // While a rerun is in progress, the result of an earlier attempt may be outdated.
  if (run.status !== 'completed' && job && job.run_attempt < run.run_attempt) return 'running';
  if (job?.status === 'completed') {
    if (job.conclusion === 'success') return 'success';
    // `required` always runs, so it fails instead of being cancelled when its run is cancelled.
    return run.conclusion === 'cancelled' || job.conclusion === 'cancelled'
      ? 'cancelled'
      : 'failed';
  }
  // GitHub lists a job only once the jobs it needs have finished.
  if (run.status !== 'completed') return 'running';
  return run.conclusion === 'cancelled' ? 'cancelled' : 'missing';
}

/** @type {ReadPages} */
async function readPagesWithGh(endpoint) {
  const {stdout} = await execFile('gh', ['api', '--paginate', '--slurp', endpoint], {
    maxBuffer: 64 * 1024 * 1024,
  });
  return JSON.parse(stdout);
}

/**
 * Reads workflow runs and jobs instead of commit check runs. Any app can create a check run named
 * `required`, but only GitHub Actions creates the jobs of a workflow run.
 *
 * @param {string} commit Full commit SHA.
 * @param {ReadPages} [readPages]
 * @returns {Promise<RequiredCheck>}
 */
export async function readRequiredCheck(commit, readPages = readPagesWithGh) {
  const runPages = /** @type {{workflow_runs: WorkflowRun[]}[]} */ (
    await readPages(
      `repos/{owner}/{repo}/actions/workflows/${WORKFLOW}/runs?head_sha=${commit}&branch=${BRANCH}&event=push&per_page=100`,
    )
  );
  const run = selectRun(
    runPages.flatMap((page) => page.workflow_runs),
    commit,
  );
  if (!run) return {commit, state: 'missing'};
  const jobPages = /** @type {{jobs: WorkflowJob[]}[]} */ (
    await readPages(`repos/{owner}/{repo}/actions/runs/${run.id}/jobs?filter=latest&per_page=100`)
  );
  return {
    commit,
    run,
    state: evaluateRun(
      run,
      jobPages.flatMap((page) => page.jobs),
    ),
  };
}

/**
 * Explains the result: which commit, which run, and what to do unless the check succeeded.
 *
 * @param {RequiredCheck} check
 */
export function describeRequiredCheck({commit, state, run}) {
  const subject = `The "${JOB}" check`;
  const target = `commit ${commit}`;
  if (!run) {
    return [
      `${subject} is missing: the Development workflow has no push run on ${BRANCH} for ${target}.`,
      `Only the last commit of a push to ${BRANCH} gets a run, and "[skip ci]" commits get none.`,
      'If the commit was just pushed, try again in a minute. Otherwise release a commit that has a run.',
    ].join('\n');
  }
  const rerun = `gh run rerun ${run.id}`;
  switch (state) {
    case 'success':
      return `${subject} succeeded for ${target}: ${run.html_url}`;
    case 'running':
      return [
        `${subject} has not finished for ${target}: ${run.html_url}`,
        `Wait for it with "gh run watch ${run.id}", then try again.`,
      ].join('\n');
    case 'cancelled':
      return [
        `${subject} was cancelled for ${target}: ${run.html_url}`,
        `A newer push to ${BRANCH} cancels older runs. Rerun it with "${rerun}", then try again once it succeeded.`,
      ].join('\n');
    case 'failed':
      return [
        `${subject} failed for ${target}: ${run.html_url}`,
        `If the failure was temporary, rerun it with "${rerun} --failed" and try again once it succeeded.`,
        `Otherwise fix the problem on ${BRANCH} and release a commit that passes.`,
      ].join('\n');
    case 'missing':
      return [
        `${subject} is missing from the Development run for ${target}: ${run.html_url}`,
        `Rerun it with "${rerun}", then try again once it succeeded.`,
      ].join('\n');
  }
}

if (import.meta.main) {
  // HEAD is a commit even when the workflow was started by an annotated tag.
  const {stdout} = await execFile('git', ['rev-parse', 'HEAD^{commit}']);
  const check = await readRequiredCheck(stdout.trim());
  if (check.state === 'success') {
    console.log(describeRequiredCheck(check));
  } else {
    console.error(`✖ Release refused. ${describeRequiredCheck(check)}`);
    process.exitCode = 1;
  }
}
