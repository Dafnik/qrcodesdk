// @ts-check
import assert from 'node:assert/strict';
import {execFile as execFileCallback} from 'node:child_process';
import {mkdtemp, readFile, readdir, rm, writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import process from 'node:process';
import {test} from 'node:test';
import {promisify} from 'node:util';

import {extractChangelog} from './extract-changelog.mjs';

const execFile = promisify(execFileCallback);
const script = path.join(import.meta.dirname, 'extract-changelog.mjs');

const changelog = `# @qrcodesdk/core

## 0.0.10

### Patch Changes

- Newest

## 0.0.2

### Minor Changes

- Middle

### Patch Changes

- Updated dependencies

## 0.0.1

### Patch Changes

- Initial release
`;

test('extracts the first, a middle and the last section', () => {
  assert.equal(
    extractChangelog(changelog, '0.0.10'),
    '## 0.0.10\n\n### Patch Changes\n\n- Newest\n',
  );
  assert.equal(
    extractChangelog(changelog, '0.0.2'),
    '## 0.0.2\n\n### Minor Changes\n\n- Middle\n\n### Patch Changes\n\n- Updated dependencies\n',
  );
  assert.equal(
    extractChangelog(changelog, '0.0.1'),
    '## 0.0.1\n\n### Patch Changes\n\n- Initial release\n',
  );
});

test('reads Windows line endings', () => {
  assert.equal(
    extractChangelog(changelog.replaceAll('\n', '\r\n'), '0.0.1'),
    '## 0.0.1\n\n### Patch Changes\n\n- Initial release\n',
  );
});

for (const [name, block] of [
  ['a code block', '```md\n## 0.0.1\n## Heading\n```'],
  ['an indented code block of a list item', '- Item\n\n  ```md\n## 0.0.1\n  ```'],
  ['a code block that starts a list item', '- ```md\n## 0.0.1\n  ```'],
  ['a code block that contains an indented fence', '```md\n    ```\n## 0.0.1\n```'],
  ['a tilde code block', '~~~\n```\n## 0.0.1\n~~~'],
  ['a code block that contains a shorter fence', '````md\n```\n## 0.0.1\n```\n````'],
  ['a code block that contains an opening fence', '```md\n```js\n## 0.0.1\n```'],
]) {
  test(`does not end or start a section at a heading in ${name}`, () => {
    const section = `## 0.0.2\n\n${block}\n\nAfter\n`;
    const text = `# Title\n\n${section}\n## 0.0.1\n\n- Initial release\n`;
    assert.equal(extractChangelog(text, '0.0.2'), section);
    assert.equal(extractChangelog(text, '0.0.1'), '## 0.0.1\n\n- Initial release\n');
  });
}

test('inline code that starts a line does not open a code block', () => {
  assert.equal(
    extractChangelog('## 0.0.2\n\n```inline``` text\n\n## 0.0.1\n\n- Old\n', '0.0.2'),
    '## 0.0.2\n\n```inline``` text\n',
  );
});

test('refuses a missing section and does not match similar versions', () => {
  for (const version of ['0.0.3', '0.0', '0.0.1-beta.1', '0x0.1']) {
    assert.throws(() => extractChangelog(changelog, version), /No "## .+" section found/u);
  }
});

test('refuses a section without notes', () => {
  for (const text of [
    '## 0.0.2\n\n## 0.0.1\n\n- Old\n',
    '## 0.0.2\n\n### Patch Changes\n\n## 0.0.1\n\n- Old\n',
    '## 0.0.1\n\n- Old\n\n## 0.0.2\n',
  ]) {
    assert.throws(() => extractChangelog(text, '0.0.2'), /section is empty/u);
  }
});

test('the command writes the release notes, or fails without writing them', async (context) => {
  const cwd = await mkdtemp(path.join(tmpdir(), 'changelog-'));
  context.after(() => rm(cwd, {recursive: true}));
  await writeFile(path.join(cwd, 'CHANGELOG.md'), changelog);

  for (const args of [['CHANGELOG.md', '9.9.9'], ['missing.md', '0.0.1'], ['CHANGELOG.md']]) {
    await assert.rejects(execFile(process.execPath, [script, ...args], {cwd}), {code: 1});
  }
  assert.deepEqual(await readdir(cwd), ['CHANGELOG.md']);

  await execFile(process.execPath, [script, 'CHANGELOG.md', '0.0.1'], {cwd});
  assert.equal(
    await readFile(path.join(cwd, 'RELEASE_CHANGELOG.md'), 'utf8'),
    extractChangelog(changelog, '0.0.1'),
  );
});
