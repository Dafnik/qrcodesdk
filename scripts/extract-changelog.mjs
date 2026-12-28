// @ts-check
/**
 * Writes the changelog section of one version to `RELEASE_CHANGELOG.md`, the GitHub release notes.
 *
 * The release workflow runs this without installed packages, so it must not import third-party
 * packages:
 *
 *   node scripts/extract-changelog.mjs packages/core/CHANGELOG.md 1.2.3
 */
import {readFile, writeFile} from 'node:fs/promises';
import process from 'node:process';

const OUTPUT = 'RELEASE_CHANGELOG.md';

/**
 * Returns the section including its `## <version>` heading.
 *
 * @param {string} changelog
 * @param {string} version
 */
export function extractChangelog(changelog, version) {
  /** @type {string[] | undefined} */
  let section;
  let hasNotes = false;
  /** @type {{fence: string; indent: number} | undefined} */
  let open;

  for (const line of changelog.split(/\r?\n/u)) {
    // Lines in a code block are never headings. List items indent their code blocks.
    const isHeading = !open && /^#{1,6}\s/u.test(line);
    if (open) {
      const [, indent = '', fence] = /^(\s*)(`{3,}|~{3,})\s*$/u.exec(line) ?? [];
      // A fence that is indented by four or more spaces is content of the code block.
      if (fence?.startsWith(open.fence) && indent.length <= open.indent + 3) open = undefined;
    } else {
      const [, indent = '', fence] =
        /^(\s*(?:(?:[-*+]|\d+[.)])\s+)*)(`{3,}(?!.*`)|~{3,})/u.exec(line) ?? [];
      if (fence) open = {fence, indent: indent.length};
    }

    if (isHeading && /^##?\s/u.test(line)) {
      if (section) break;
      if (line.trimEnd() === `## ${version}`) section = [];
    }
    section?.push(line);
    if (section && !isHeading && line.trim()) hasNotes = true;
  }

  if (!section) throw new Error(`No "## ${version}" section found.`);
  if (!hasNotes) throw new Error(`The "## ${version}" section is empty.`);
  return `${section.join('\n').trimEnd()}\n`;
}

if (import.meta.main) {
  const [file, version, ...rest] = process.argv.slice(2);
  if (!file || !version || rest.length > 0) {
    console.error('Usage: node scripts/extract-changelog.mjs <changelog> <version>');
    process.exit(1);
  }
  try {
    await writeFile(OUTPUT, extractChangelog(await readFile(file, 'utf8'), version));
    console.log(`Wrote the ${version} section of ${file} to ${OUTPUT}.`);
  } catch (error) {
    console.error(`✖ ${file}: ${error instanceof Error ? error.message : String(error)}`);
    process.exitCode = 1;
  }
}
