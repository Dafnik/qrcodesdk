/** Trusted workflow helpers. These run without package installation or PR code. */
import {Buffer} from 'node:buffer';
import {createHash} from 'node:crypto';
import {readFile, stat} from 'node:fs/promises';
import {setTimeout as sleep} from 'node:timers/promises';
import {isDeepStrictEqual} from 'node:util';

import {shortSha} from '../commit.ts';
import {formatSizeComparison, parseSizeSummary} from './comparison.ts';

type Github = {
  request<T>(route: string, parameters: Record<string, unknown>): Promise<{data: T}>;
};
type Repository = {owner: string; repo: string};
type Pull = {
  number: number;
  created_at: string;
  closed_at: string | null;
  head: {sha: string; ref: string; repo: {id: number} | null};
};
type Comment = {id: number; body: string; user: {login: string}};
type Run = {
  id: number;
  run_attempt: number;
  event: string;
  head_branch: string;
  head_sha: string;
  head_repository: {id: number; owner: {login: string}};
  created_at: string;
  conclusion: string | null;
  path: string;
};
type Artifact = {id: number; name: string; expired: boolean; size_in_bytes: number};

export const COMMENT_MARKER = '<!-- qrcodesdk-size-report -->';
const BASELINE_PATH = 'packages/perf/baseline/size.json';
const MAX_REPORT_BYTES = 20 * 1024 * 1024;
const SHA = /^[a-f0-9]{40}$/;
// GitHub rejects comments longer than 65,536 characters. The limit leaves room for the heading,
// links, and markers around the report body.
const MAX_COMMENT_BODY_LENGTH = 58_000;
const BASELINE_RETRY_DELAYS_MS = [5_000, 20_000, 60_000];
const TRUNCATED_COMMENT_BODY_LENGTH = MAX_COMMENT_BODY_LENGTH - 1_000;

async function list<T>(
  github: Github,
  route: string,
  parameters: Record<string, unknown>,
): Promise<T[]> {
  const result: T[] = [];
  for (let page = 1; ; page++) {
    const {data} = await github.request<T[]>(route, {...parameters, per_page: 100, page});
    result.push(...data);
    if (data.length < 100) return result;
  }
}

function isMeasurement(run: Run): boolean {
  return (
    run.path.split('@')[0] === '.github/workflows/size.yml' &&
    run.event === 'pull_request' &&
    run.conclusion !== 'cancelled' &&
    SHA.test(run.head_sha)
  );
}

/**
 * A PR only triggers runs while it is open. The dates tell apart PRs that were opened one after the
 * other from the same branch and commit. A rerun keeps the creation date of its run.
 */
function matches(pull: Pull, run: Run): boolean {
  const created = Date.parse(run.created_at);
  return (
    pull.head.sha === run.head_sha &&
    pull.head.ref === run.head_branch &&
    pull.head.repo?.id === run.head_repository.id &&
    Date.parse(pull.created_at) <= created &&
    (pull.closed_at === null || Date.parse(pull.closed_at) >= created)
  );
}

/**
 * Finds the PR of a run through API identities, not artifacts. The run's own `pull_requests` only
 * lists open PRs, and none for forks. Closed PRs are found after their branch was deleted, but not
 * after their fork was deleted, because GitHub then no longer knows the head repository.
 */
async function findPull(
  github: Github,
  repository: Repository,
  run: Run,
  state: 'open' | 'all',
): Promise<Pull | undefined> {
  const pulls = await list<Pull>(github, 'GET /repos/{owner}/{repo}/pulls', {
    ...repository,
    state,
    head: `${run.head_repository.owner.login}:${run.head_branch}`,
  });
  const matching: Pull[] = [];
  for (const pull of pulls) {
    if (!matches(pull, run)) continue;
    // Several PRs can share a branch and commit, and a closed PR keeps its commit when the branch
    // moves on. Only the comment tells whether the run belongs to a closed PR.
    if (pull.closed_at !== null) {
      const {stamp} = await findComment(github, repository, pull.number);
      if (Number(stamp?.[1]) !== run.id) continue;
    }
    matching.push(pull);
  }
  if (matching.length > 1) throw new Error('Cannot unambiguously associate the size run with a PR');
  return matching[0];
}

/** Finds the bot comment and its stamp: run, attempt and state. */
async function findComment(github: Github, repository: Repository, pr: number) {
  const comments = await list<Comment>(
    github,
    'GET /repos/{owner}/{repo}/issues/{issue_number}/comments',
    {...repository, issue_number: pr},
  );
  const previous = comments.find(
    (item) => item.user.login === 'github-actions[bot]' && item.body.startsWith(COMMENT_MARKER),
  );
  const stamp = previous?.body.match(/<!-- size-run:(\d+):(\d+):(pending|complete) -->/);
  return {previous, stamp};
}

async function comment(
  github: Github,
  repository: Repository,
  pr: number,
  run: Run,
  content: string,
  pending = false,
): Promise<void> {
  const {previous, stamp} = await findComment(github, repository, pr);
  if (stamp) {
    const newerRun = Number(stamp[1]) > run.id;
    const sameRun = Number(stamp[1]) === run.id;
    const newerAttempt = sameRun && Number(stamp[2]) > run.run_attempt;
    const alreadyComplete =
      sameRun && Number(stamp[2]) === run.run_attempt && stamp[3] === 'complete' && pending;
    if (newerRun || newerAttempt || alreadyComplete) return;
  }
  const body = `${COMMENT_MARKER}\n<!-- size-run:${run.id}:${run.run_attempt}:${pending ? 'pending' : 'complete'} -->\n${content}`;
  if (previous) {
    await github.request('PATCH /repos/{owner}/{repo}/issues/comments/{comment_id}', {
      ...repository,
      comment_id: previous.id,
      body,
    });
  } else {
    await github.request('POST /repos/{owner}/{repo}/issues/{issue_number}/comments', {
      ...repository,
      issue_number: pr,
      body,
    });
  }
}

function runLink(repository: Repository, run: Run): string {
  return `https://github.com/${repository.owner}/${repository.repo}/actions/runs/${run.id}`;
}

export async function prepareSizeComment(
  github: Github,
  repository: Repository,
  run: Run,
  action: string,
): Promise<{pr: number; artifact?: number} | undefined> {
  if (!isMeasurement(run)) return undefined;
  // A PR can be merged or closed before its measurement completes. Its comment still needs a result.
  const pull = await findPull(github, repository, run, action === 'completed' ? 'all' : 'open');
  if (!pull) return undefined;
  if (action === 'requested') {
    // A delayed requested event must not replace results from the completed run.
    const {data} = await github.request<{status: string}>(
      'GET /repos/{owner}/{repo}/actions/runs/{run_id}',
      {...repository, run_id: run.id},
    );
    if (data.status !== 'completed') {
      await comment(
        github,
        repository,
        pull.number,
        run,
        `### Size report\n\nMeasuring PR \`${run.head_sha}\` against the daily committed main baseline. Previous results are outdated.\n\n[Measurement run](${runLink(repository, run)}). Size changes are informational.`,
        true,
      );
    }
    return undefined;
  }
  if (action !== 'completed') return undefined;
  const {data} = await github.request<{artifacts: Artifact[]}>(
    'GET /repos/{owner}/{repo}/actions/runs/{run_id}/artifacts',
    {...repository, run_id: run.id, name: 'size-report', per_page: 100},
  );
  const artifacts = data.artifacts.filter(
    (item) =>
      item.name === 'size-report' && !item.expired && item.size_in_bytes <= MAX_REPORT_BYTES,
  );
  return {pr: pull.number, ...(artifacts.length === 1 ? {artifact: artifacts[0]!.id} : {})};
}

async function readSizeSummaryFile(
  file: string,
): Promise<{content: string; summary: ReturnType<typeof parseSizeSummary>}> {
  if ((await stat(file)).size > MAX_REPORT_BYTES) throw new Error('Size report exceeds 20 MiB');
  const content = await readFile(file, 'utf8');
  return {content, summary: parseSizeSummary(JSON.parse(content) as unknown)};
}

export async function publishSizeReport(
  github: Github,
  repository: Repository,
  run: Run,
  pr: number,
  reportFile: string,
  baselineFile: string,
): Promise<void> {
  if (!isMeasurement(run)) return;
  const pull = await findPull(github, repository, run, 'all');
  if (!pull || pull.number !== pr) return;
  let body: string;
  try {
    // The baseline is read from the publisher's trusted checkout, never from the PR artifact.
    const {summary: before} = await readSizeSummaryFile(baselineFile);
    const {summary: after} = await readSizeSummaryFile(reportFile);
    body = `Baseline source \`${before.commit}\`, measured ${before.generatedAt}.\n\n${formatSizeComparison(before, after)}`;
    if (run.conclusion !== 'success') {
      body = `The measurement run reported problems. These results may be incomplete.\n\n${body}`;
    }
  } catch (error) {
    console.error('Could not compare the size report with the baseline:', error);
    body =
      'Size measurement could not complete. The build may have failed, or the report or committed baseline may be missing or invalid. See the run logs for details.';
  }
  const prefix = `### Size report\n\nPR \`${run.head_sha}\` compared with the committed daily main baseline.\n\n[Full JSON report and run logs](${runLink(repository, run)})\n\n`;
  if (body.length > MAX_COMMENT_BODY_LENGTH) {
    body = `${body.slice(0, TRUNCATED_COMMENT_BODY_LENGTH)}\n\nReport shortened to fit the PR comment. Full results are attached to the workflow run.`;
  }
  await comment(github, repository, pr, run, prefix + body);
}

/** GitHub outages and conflicts. Octokit also reports network errors as status 500. */
function isTransient(error: unknown): boolean {
  const status = error instanceof Error && 'status' in error ? error.status : undefined;
  return typeof status === 'number' && (status >= 500 || status === 429 || status === 409);
}

/** The SHA that Git gives a file with this content. */
function blobSha(content: string): string {
  return createHash('sha1')
    .update(`blob ${Buffer.byteLength(content)}\0`)
    .update(content)
    .digest('hex');
}

/** Everything in a report except when, from which commit and on which machine it was measured. */
function measurements(content: string): unknown {
  const report = JSON.parse(content) as Record<string, unknown>;
  return {...report, generatedAt: undefined, commit: undefined, environment: undefined};
}

function hasSameMeasurements(previous: string, content: string): boolean {
  try {
    return isDeepStrictEqual(measurements(previous), measurements(content));
  } catch {
    // Replace a missing or invalid baseline.
    return false;
  }
}

async function writeSizeBaseline(
  github: Github,
  repository: Repository,
  content: string,
  sourceCommit: string,
): Promise<void> {
  const {data: main} = await github.request<{sha: string}>(
    'GET /repos/{owner}/{repo}/commits/main',
    {
      ...repository,
    },
  );
  const readBaseline = async (ref: string) => {
    const {data} = await github.request<{sha: string; content: string}>(
      'GET /repos/{owner}/{repo}/contents/{path}',
      {...repository, path: BASELINE_PATH, ref},
    );
    return data;
  };
  if (main.sha !== sourceCommit) {
    // GitHub can commit the file and still answer with an error. The retry then finds this report.
    if ((await readBaseline('main')).sha === blobSha(content)) {
      console.log('The size baseline is already committed.');
      return;
    }
    throw new Error('Main changed during measurement. Rerun the baseline workflow.');
  }
  // Read the file of the measured commit, not of main, which can change after the check above.
  // GitHub then rejects the update if main has another baseline by now.
  const previous = await readBaseline(sourceCommit);
  if (hasSameMeasurements(Buffer.from(previous.content, 'base64').toString('utf8'), content)) {
    console.log('No size changed. Keeping the committed baseline.');
    return;
  }
  await github.request('PUT /repos/{owner}/{repo}/contents/{path}', {
    ...repository,
    path: BASELINE_PATH,
    branch: 'main',
    sha: previous.sha,
    message: 'chore: update size baseline [skip ci]',
    content: Buffer.from(content).toString('base64'),
  });
}

/** The daily workflow's separate write job updates this one fixed file through the Contents API. */
export async function commitSizeBaseline(
  github: Github,
  repository: Repository,
  reportFile: string,
  sourceCommit: string,
  wait: (milliseconds: number) => Promise<unknown> = sleep,
): Promise<void> {
  if (!SHA.test(sourceCommit)) throw new Error('Invalid source commit');
  const {content, summary} = await readSizeSummaryFile(reportFile);
  if (summary.commit !== shortSha(sourceCommit)) throw new Error('Baseline source commit mismatch');
  for (let attempt = 0; ; attempt++) {
    try {
      // Every attempt reads main and the committed file again, so a retry never relies on old state.
      return await writeSizeBaseline(github, repository, content, sourceCommit);
    } catch (error) {
      const delay = BASELINE_RETRY_DELAYS_MS[attempt];
      if (delay === undefined || !isTransient(error)) throw error;
      console.warn(
        `Committing the baseline failed. Retrying in ${delay / 1_000} s:`,
        String(error),
      );
      await wait(delay);
    }
  }
}
