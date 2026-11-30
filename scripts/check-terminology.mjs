// @ts-check
import {execFileSync} from 'node:child_process';
import {existsSync} from 'node:fs';
import {readFile} from 'node:fs/promises';
import {extname, resolve} from 'node:path';
import process from 'node:process';

const workspaceRoot = resolve(import.meta.dirname, '..');
const textExtensions = new Set([
  '.astro',
  '.css',
  '.html',
  '.js',
  '.json',
  '.jsx',
  '.md',
  '.mdx',
  '.mjs',
  '.svelte',
  '.ts',
  '.tsx',
  '.vue',
  '.yaml',
  '.yml',
]);
const skippedFiles = new Set(['pnpm-lock.yaml', 'scripts/check-terminology.mjs']);

/** @type {[description: string, pattern: RegExp][]} */
const rules = [
  ['legacy payload type', /\bQRCode(?:InputData|EncodedData)\b/g],
  [
    'legacy center-image type',
    /\bQRCode(?:ImageOverlayOptions|SVGImageOptions|CanvasImageOptions)\b/g,
  ],
  ['legacy center-image method', /\bplaceImage\s*\(/g],
  ['legacy builder method', /\.(?:config|data)\s*\(/g],
  [
    'legacy framework payload prop',
    /<(?:QRCode(?:SVG|Image|PNG|WebP|GIF|Canvas)|qrcode-(?:svg|image|png|webp|gif|canvas))\b[^>]{0,500}\b(?::|\[)?data(?:\])?=/g,
  ],
  ['legacy CLI payload option', /--input(?:\s|[=<])/g],
  ['legacy CLI positional payload', /\[data\]/g],
  ['legacy scan-reliability term', /\b(?:scan|scanning)[- ](?:safe|safety)\b/gi],
  ['legacy center-image term', /\b(?:image|visual|PNG) overlays?\b/gi],
  ['legacy styled-drawing term', /\bstyle plans?\b/gi],
  ['legacy module-size term', /\brender size\b/gi],
  ['legacy runtime term', /\bruntime-agnostic\b/gi],
  ['legacy module identifiers', /\bdots(?:Type|Color)\b/g],
  [
    'legacy playground options name',
    /\b(?:PlaygroundConfig|playgroundConfig|QrConfig)\b|playground-config/g,
  ],
];

const violations = [];

for (const relativePath of listFiles()) {
  if (skippedFiles.has(relativePath) || !textExtensions.has(extname(relativePath))) continue;
  const path = resolve(workspaceRoot, relativePath);
  // Tracked files deleted in the working tree are still listed.
  if (!existsSync(path)) continue;

  const source = await readFile(path, 'utf8');
  for (const [description, pattern] of rules) {
    pattern.lastIndex = 0;
    for (const match of source.matchAll(pattern)) {
      const line = source.slice(0, match.index).split('\n').length;
      violations.push(`${relativePath}:${line}: ${description}: ${JSON.stringify(match[0])}`);
    }
  }
}

if (violations.length > 0) {
  console.error(`Non-canonical terminology found:\n${violations.join('\n')}`);
  process.exitCode = 1;
} else {
  console.log('Terminology check passed.');
}

/** Tracked and untracked files that Git does not ignore, relative to the workspace root. */
function listFiles() {
  const output = execFileSync(
    'git',
    ['ls-files', '-z', '--cached', '--others', '--exclude-standard', '--deduplicate'],
    {cwd: workspaceRoot, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024},
  );
  return output.split('\0').filter(Boolean);
}
