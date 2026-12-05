import {readFileSync} from 'node:fs';
import {URL} from 'node:url';

/**
 * @param {string[]} reporters
 * @param {string} configUrl
 * @returns {(string | ['github-actions', {jobSummary: {title: string}}])[]}
 */
export function withPackageSummary(reporters, configUrl) {
  if (!reporters.includes('github-actions')) return reporters;

  /** @type {{name: string}} */
  const {name} = JSON.parse(readFileSync(new URL('./package.json', configUrl), 'utf8'));
  return reporters.map((reporter) =>
    reporter === 'github-actions' ? [reporter, {jobSummary: {title: name}}] : reporter,
  );
}
