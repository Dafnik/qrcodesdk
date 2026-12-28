import assert from 'node:assert/strict';
import {mkdir, mkdtemp, readFile, rm, writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {test} from 'node:test';
import {URL} from 'node:url';

import {assertReadmeCurrent, generateReadme} from './generate-readmes.mjs';

const GENERATE_COMMAND = 'pnpm turbo run generate-readmes --filter=docs';
const GENERATE_INSTRUCTION = `Run \`${GENERATE_COMMAND}\` to update`;

test('generates README banners and stale-file errors with the Turbo command', async (context) => {
  const docsRoot = await mkdtemp(path.join(tmpdir(), 'qrcodesdk-readmes-'));
  const contentRoot = path.join(docsRoot, 'src/content/docs');
  const sourceDirectory = path.join(contentRoot, 'packages');
  const source = path.join(sourceDirectory, 'example.mdx');
  const output = path.join(docsRoot, 'README.md');

  context.after(() => rm(docsRoot, {force: true, recursive: true}));

  await mkdir(sourceDirectory, {recursive: true});
  await writeFile(
    source,
    `---
title: '@qrcodesdk/react'
description: Example package.
packageName: '@qrcodesdk/react'
related: []
---

import PackageComponents from './package-components.astro';

Example package documentation.

<PackageComponents selector={true} />
`,
  );

  const {content} = await generateReadme(
    {
      id: 'example',
      source: 'src/content/docs/packages/example.mdx',
      output: 'README.md',
      codeLanguage: 'ts',
    },
    {contentRoot, docsRoot, workspaceRoot: docsRoot},
  );

  assert.ok(content.includes(GENERATE_INSTRUCTION));
  assert.ok(content.includes('`QRCodeSVG`'));
  assert.ok(content.includes('`qrcode-svg`'));
  assert.ok(content.includes('`className`'));
  assert.ok(content.includes('`payload`'));
  assert.ok(!content.includes('`data` | `string \\| number`'));
  assert.ok(content.includes('`string \\| number`'));
  await assert.rejects(assertReadmeCurrent(content, output, docsRoot), {
    message: `README.md is stale. Run \`${GENERATE_COMMAND}\`.`,
  });

  await writeFile(output, content);
  await assert.doesNotReject(assertReadmeCurrent(content, output, docsRoot));
});

test('renders Starlight tabs as consecutive sections headed by their labels', async (context) => {
  const docsRoot = await mkdtemp(path.join(tmpdir(), 'qrcodesdk-readmes-tabs-'));
  context.after(() => rm(docsRoot, {recursive: true, force: true}));
  const contentRoot = path.join(docsRoot, 'src/content/docs');
  const sourceDirectory = path.join(contentRoot, 'packages');
  await mkdir(sourceDirectory, {recursive: true});
  await writeFile(
    path.join(sourceDirectory, 'example.mdx'),
    `---
title: '@qrcodesdk/react'
description: Example package.
packageName: '@qrcodesdk/react'
related: []
---

import {TabItem, Tabs} from '@astrojs/starlight/components';

## Live examples

<Tabs syncKey="example">
  <TabItem label="SVG">

SVG panel.

  </TabItem>
  <TabItem label="PNG">

PNG panel.

  </TabItem>
</Tabs>
`,
  );

  const {content} = await generateReadme(
    {
      id: 'example',
      source: 'src/content/docs/packages/example.mdx',
      output: 'README.md',
      codeLanguage: 'ts',
    },
    {contentRoot, docsRoot, workspaceRoot: docsRoot},
  );

  assert.match(content, /### SVG\n\nSVG panel\.\n\n### PNG\n\nPNG panel\./);
  assert.ok(!content.includes('Tabs'));
});

const ADAPTER_ENTRIES = {
  angular: 'src/public-api.ts',
  react: 'src/index.ts',
  'react-native': 'src/index.ts',
  solid: 'src/index.ts',
  svelte: 'src/lib/index.ts',
  vue: 'src/index.ts',
};

for (const [adapter, entry] of Object.entries(ADAPTER_ENTRIES)) {
  test(`the ${adapter} docs list every export of the adapter`, async () => {
    const read = (file) => readFile(new URL(`../../../../${file}`, import.meta.url), 'utf8');
    const source = await read(`packages/${adapter}/${entry}`);
    const page = await read(`apps/docs/src/content/docs/packages/${adapter}.mdx`);
    const [, publicAPI] = page.split('## Public API');

    assert.doesNotMatch(
      source,
      /^export\s+(?!(?:type\s+)?\{)/mu,
      'the entry must list its exports as `export {name}`',
    );
    assert.deepEqual(
      readNames(publicAPI, new RegExp(`import \\{([^}]*)\\} from '@qrcodesdk/${adapter}'`, 'gu')),
      readNames(source, /export\s+(?:type\s+)?\{([^}]*)\}/gu),
    );
  });
}

/** Lists the names in the braces of every matching import or export, without `type` and aliases. */
function readNames(source, pattern) {
  return [...source.matchAll(pattern)]
    .flatMap(([, list]) => list.split(','))
    .map((specifier) => specifier.trim().replace(/^type\s+|^.*\s+as\s+/u, ''))
    .filter(Boolean)
    .sort();
}
