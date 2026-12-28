// @ts-check
import {execFile as execFileCallback} from 'node:child_process';
import {existsSync} from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import {setTimeout as sleep} from 'node:timers/promises';
import {promisify} from 'node:util';

import {isMinimum, publishedRange} from './dependency-ranges.mjs';
import {findRejectedPeer, planWaves, selectDependencySource} from './release-plan.mjs';
import {describeRequiredCheck, readRequiredCheck} from './required-check.mjs';
import {SDK_SCOPE as SCOPE, readSdkPackageDirectories} from './sdk-packages.mjs';

const execFile = promisify(execFileCallback);

const REMOTE = 'origin';
const MAIN_BRANCH = 'main';
const POLL_INTERVAL_MS = 15_000;
const TIMEOUT_MS = 20 * 60_000;
/** @type {readonly DependencyField[]} */
const DEPENDENCY_FIELDS = ['dependencies', 'peerDependencies', 'optionalDependencies'];

const dryRun = process.argv.includes('--dry-run');
const unknownArguments = process.argv.slice(2).filter((argument) => argument !== '--dry-run');
if (unknownArguments.length > 0) {
  fail(`Unknown arguments: ${unknownArguments.join(' ')}\nUsage: pnpm release:push [--dry-run]`);
}

/**
 * @typedef {{
 *   tag: string;
 *   name: string;
 *   version: string;
 *   directory: string;
 *   workflow: string;
 *   commit: string;
 *   dependencies: Map<string, string>;
 *   peerDependencies: Record<string, string>;
 *   waitsFor: string[];
 * }} Release
 * @typedef {{state: 'waiting' | 'pushed' | 'ready'; pushedAt?: number; runUrl?: string}} ReleaseStatus
 * @typedef {{headBranch: string; headSha: string; status: string; conclusion: string; url: string}} WorkflowRun
 * @typedef {'dependencies' | 'peerDependencies' | 'optionalDependencies'} DependencyField
 * @typedef {{version: string} & Partial<Record<DependencyField, Record<string, string>>>} Manifest
 */

/**
 * @param {string} command
 * @param {readonly string[]} args
 */
async function run(command, args) {
  const {stdout} = await execFile(command, args, {maxBuffer: 16 * 1024 * 1024});
  return stdout.trim();
}

/**
 * @param {string} command
 * @param {readonly string[]} args
 */
async function succeeds(command, args) {
  try {
    await execFile(command, args);
    return true;
  } catch {
    return false;
  }
}

/**
 * @param {string} message
 * @returns {never}
 */
function fail(message) {
  console.error(`\n✖ ${message}`);
  process.exit(1);
}

/** @param {unknown} error */
function errorMessage(error) {
  if (!(error instanceof Error)) return String(error);
  const {stderr} = /** @type {Error & {stderr?: string}} */ (error);
  return stderr?.trim() || error.message;
}

/** @param {string} text */
function indent(text) {
  return text.replace(/^/gmu, '  ');
}

/** @param {string} message */
function log(message) {
  const time = new Date().toLocaleTimeString('en-GB', {hour12: false});
  console.log(`[${time}] ${message}`);
}

/** @param {string} tag */
function parseTag(tag) {
  const match = /^(@qrcodesdk\/[^@]+)@(\d+\.\d+\.\d+.*)$/u.exec(tag);
  return match?.[1] && match[2] ? {name: match[1], version: match[2]} : undefined;
}

/**
 * @param {string} ref
 * @param {string} directory
 * @returns {Promise<Manifest>}
 */
async function readManifestAt(ref, directory) {
  return JSON.parse(await run('git', ['show', `${ref}:${directory}/package.json`]));
}

/**
 * @param {string} name
 * @param {string} version
 */
async function isOnNpm(name, version) {
  const response = await fetch(
    `https://registry.npmjs.org/${name.replace('/', '%2f')}/${encodeURIComponent(version)}`,
    {cache: 'no-store', headers: {accept: 'application/json'}},
  );
  if (response.status === 404) return false;
  if (!response.ok) throw new Error(`npm registry responded with ${response.status} for ${name}`);
  const published = /** @type {{version?: string}} */ (await response.json());
  return published.version === version;
}

/**
 * @param {string} name
 * @returns {Promise<Record<string, {peerDependencies?: Record<string, string>}>>} Manifests by version.
 */
async function readPublishedManifests(name) {
  const response = await fetch(`https://registry.npmjs.org/${name.replace('/', '%2f')}`, {
    cache: 'no-store',
    headers: {accept: 'application/vnd.npm.install-v1+json'},
  });
  if (response.status === 404) return {};
  if (!response.ok) throw new Error(`npm registry responded with ${response.status} for ${name}`);
  const {versions} = /** @type {{versions?: Record<string, object>}} */ (await response.json());
  return versions ?? {};
}

/** @param {Release} release */
async function findWorkflowRun(release) {
  /** @type {WorkflowRun[]} */
  const runs = JSON.parse(
    await run('gh', [
      'run',
      'list',
      '--workflow',
      release.workflow,
      '--event',
      'push',
      '--limit',
      '20',
      '--json',
      'headBranch,headSha,status,conclusion,url',
    ]),
  );
  return runs.find((workflowRun) => workflowRun.headBranch === release.tag);
}

// Collect tags that exist locally but not on the remote.
const localTags = (await run('git', ['tag', '--list', `${SCOPE}*@*`])).split('\n').filter(Boolean);
const remoteTags = new Set(
  (await run('git', ['ls-remote', '--tags', REMOTE, `refs/tags/${SCOPE}*`]))
    .split('\n')
    .filter(Boolean)
    .map((line) => (line.split('\t')[1] ?? '').replace(/^refs\/tags\//u, ''))
    .filter((ref) => !ref.endsWith('^{}')),
);
const pendingTags = localTags.filter((tag) => !remoteTags.has(tag));

if (pendingTags.length === 0) {
  console.log(`No pending ${SCOPE}* tags found.`);
  process.exit(0);
}

const packageDirectories = await readSdkPackageDirectories();

/** @type {Map<string, Release>} */
const releases = new Map();
for (const tag of pendingTags) {
  const parsed = parseTag(tag);
  if (!parsed) fail(`Cannot parse tag ${tag}.`);
  const {name, version} = parsed;
  if (releases.has(name)) {
    fail(
      `Multiple pending tags for ${name}: ${releases.get(name)?.tag}, ${tag}. Push them manually.`,
    );
  }

  const directory = packageDirectories.get(name);
  if (!directory) fail(`No workspace package found for tag ${tag}.`);
  const workflow = `release-${name.slice(SCOPE.length)}.yml`;
  if (!existsSync(path.join('.github', 'workflows', workflow))) {
    fail(`No release workflow .github/workflows/${workflow} found for ${name}.`);
  }

  const commit = await run('git', ['rev-list', '-n', '1', tag]);
  const manifest = await readManifestAt(commit, directory);
  if (manifest.version !== version) {
    fail(`Tag ${tag} points at a commit where ${name} has version ${manifest.version}.`);
  }

  /** @type {Map<string, string>} */
  const dependencies = new Map();
  /** @type {Record<string, string>} */
  const peerDependencies = {};
  for (const field of DEPENDENCY_FIELDS) {
    for (const [dependency, specifier] of Object.entries(manifest[field] ?? {})) {
      if (!dependency.startsWith(SCOPE)) continue;
      const dependencyDirectory = packageDirectories.get(dependency);
      if (!dependencyDirectory) fail(`${name} depends on unknown package ${dependency}.`);
      const {version: workspaceVersion} = await readManifestAt(commit, dependencyDirectory);
      const range = publishedRange(specifier, workspaceVersion);
      if (!range) fail(`${name} uses unsupported specifier ${specifier} for ${dependency}.`);
      dependencies.set(dependency, range);
      if (field === 'peerDependencies') peerDependencies[dependency] = range;
    }
  }

  releases.set(name, {
    tag,
    name,
    version,
    directory,
    workflow,
    commit,
    dependencies,
    peerDependencies,
    waitsFor: [],
  });
}

// Every tagged commit must already be on the remote main branch.
await run('git', ['fetch', '--quiet', REMOTE, MAIN_BRANCH]);
for (const release of releases.values()) {
  if (
    !(await succeeds('git', [
      'merge-base',
      '--is-ancestor',
      release.commit,
      `${REMOTE}/${MAIN_BRANCH}`,
    ]))
  ) {
    fail(
      `${release.tag} points at ${release.commit.slice(0, 7)}, which is not on ${REMOTE}/${MAIN_BRANCH}. Push ${MAIN_BRANCH} first.`,
    );
  }
}

// Every dependency must be on npm already or come from this batch.
for (const release of releases.values()) {
  for (const [name, range] of release.dependencies) {
    const pending = releases.get(name);
    /** @type {string[]} */
    let published = [];
    if (isMinimum(range)) {
      const manifests = await readPublishedManifests(name);
      const rejected = findRejectedPeer(
        range,
        pending ? {...manifests, [pending.version]: pending} : manifests,
        release.dependencies,
      );
      if (rejected) {
        const {version, peer, accepted, own} = rejected;
        fail(
          `${release.tag} allows ${name}@${version}, which needs ${peer}@${accepted}, but declares ${peer}@${own}. Raise the minimum of ${peer}, or raise the minimum of ${name} to a version that accepts ${peer}@${own}.`,
        );
      }
      published = Object.keys(manifests);
    } else if (!pending && (await isOnNpm(name, range))) {
      published = [range];
    }

    const source = selectDependencySource(range, pending?.version, published);
    if (source === 'pending') {
      release.waitsFor.push(name);
    } else if (!source) {
      fail(
        pending
          ? `${release.tag} needs ${name}@${range}, but the pending tag is ${pending.tag}${isMinimum(range) ? ' and no version on npm satisfies it' : ''}.`
          : `${release.tag} needs ${name}@${range}, which is neither on npm nor a pending tag.`,
      );
    }
  }
}

// Group releases into waves for the overview and detect dependency cycles.
const waves = planWaves([...releases.values()]);
if (!waves) fail('Dependency cycle between the pending tags.');

console.log('Tags to push:');
waves.forEach((wave, index) => {
  for (const release of wave) {
    const {waitsFor} = release;
    const after = waitsFor.length > 0 ? ` (after ${waitsFor.join(', ')})` : '';
    console.log(`  ${index + 1}. ${release.tag}${after}`);
  }
});

if (!dryRun && !(await succeeds('gh', ['auth', 'status']))) {
  fail(
    'The GitHub CLI (gh) must be installed and logged in to check and watch the GitHub workflows.',
  );
}

// Every tagged commit must have passed CI. The release workflow checks this again.
console.log('\nRequired checks:');
let refused = false;
for (const commit of new Set([...releases.values()].map((release) => release.commit))) {
  try {
    const check = await readRequiredCheck(commit);
    refused ||= check.state !== 'success';
    console.log(indent(describeRequiredCheck(check)));
  } catch (error) {
    refused = true;
    console.log(indent(`Could not read the checks of commit ${commit}: ${errorMessage(error)}`));
  }
}

if (dryRun) {
  const outcome = refused ? ' Without --dry-run, the checks above would stop the release.' : '';
  console.log(`\nDry run: nothing was pushed.${outcome}`);
  process.exit(0);
}

if (refused) fail('Nothing was pushed, because not every tagged commit passed the required check.');

/** @type {Map<string, ReleaseStatus>} */
const status = new Map([...releases.keys()].map((name) => [name, {state: 'waiting'}]));

/** @param {string} name */
function statusOf(name) {
  const current = status.get(name);
  if (!current) throw new Error(`No release status for ${name}`);
  return current;
}

function printSummary() {
  console.log('\nSummary:');
  for (const release of releases.values()) {
    const {state, runUrl} = statusOf(release.name);
    const label = {ready: 'published', pushed: 'pushed, not yet published', waiting: 'not pushed'}[
      state
    ];
    console.log(`  ${release.tag}: ${label}${runUrl ? ` (${runUrl})` : ''}`);
  }
}

/**
 * @param {string} message
 * @returns {never}
 */
function abort(message) {
  printSummary();
  fail(message);
}

console.log('');
while ([...status.values()].some(({state}) => state !== 'ready')) {
  const readyToPush = [...releases.values()].filter(
    (release) =>
      statusOf(release.name).state === 'waiting' &&
      release.waitsFor.every((name) => statusOf(name).state === 'ready'),
  );
  // GitHub does not create push events when more than three tags are pushed at once.
  for (const release of readyToPush) {
    log(`Pushing ${release.tag}`);
    try {
      await run('git', ['-c', 'push.followTags=false', 'push', REMOTE, `refs/tags/${release.tag}`]);
    } catch (error) {
      abort(`Pushing ${release.tag} failed: ${errorMessage(error)}`);
    }
    Object.assign(statusOf(release.name), {state: 'pushed', pushedAt: Date.now()});
  }

  await sleep(POLL_INTERVAL_MS);

  for (const release of releases.values()) {
    const current = statusOf(release.name);
    if (current.state !== 'pushed') continue;

    try {
      if (await isOnNpm(release.name, release.version)) {
        current.state = 'ready';
        log(`${release.name}@${release.version} is available on npm`);
        continue;
      }

      const workflowRun = await findWorkflowRun(release);
      if (workflowRun && !current.runUrl) {
        current.runUrl = workflowRun.url;
        log(`${release.tag}: watching ${workflowRun.url}`);
      }
      if (workflowRun?.status === 'completed' && workflowRun.conclusion !== 'success') {
        abort(
          `The release workflow for ${release.tag} ended with "${workflowRun.conclusion}": ${workflowRun.url}`,
        );
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      log(`${release.tag}: status check failed, retrying (${message})`);
    }

    if (current.pushedAt !== undefined && Date.now() - current.pushedAt > TIMEOUT_MS) {
      abort(
        `${release.name}@${release.version} did not appear on npm within ${TIMEOUT_MS / 60_000} minutes.`,
      );
    }
  }
}

printSummary();
console.log('\n✔ All tags pushed and published.');
