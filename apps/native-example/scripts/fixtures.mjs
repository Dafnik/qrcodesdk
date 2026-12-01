import {readFile} from 'node:fs/promises';

const {cases, update} = JSON.parse(
  await readFile(new URL('../fixtures.json', import.meta.url), 'utf8'),
);

/** Every case the app can render, in the order of its controls. */
export const fixtures = cases;
const updated = fixtures.find((fixture) => fixture.id === update.case);
/** The case whose payload the flow changes after its first render. */
export const updatedFixture = {...updated, payload: updated.payload + update.suffix};

const isImage = (fixture) => fixture.format !== 'svg';

/** Every screenshot the flow takes, in order, with the payload it must decode to. */
export const screenshotCases = [
  ...fixtures.flatMap((fixture) => [
    {...fixture, screenshot: fixture.id},
    // Image components also show the bytes returned by toDataURL(), so the export decodes too.
    ...(isImage(fixture) ? [{...fixture, screenshot: `${fixture.id}-export`}] : []),
  ]),
  {...updatedFixture, screenshot: `${updatedFixture.id}-updated`},
];

const scrollTo = (id, direction) => [
  '- scrollUntilVisible:',
  `    element: {id: ${JSON.stringify(id)}}`,
  `    direction: ${direction}`,
];
const screenshot = (caption, name) => [
  '- extendedWaitUntil:',
  '    visible:',
  '      id: fixture-name',
  `      text: ${JSON.stringify(caption)}`,
  '    timeout: 15000',
  '- waitForAnimationToEnd',
  `- takeScreenshot: ${name}`,
];

// Android shows "<app> isn't responding" when a system app stalls on a slow emulator. While that
// dialog is open, Maestro cannot see the app, so the current step fails. Each case therefore
// retries from its first step after tapping Wait, which keeps the stalled app running and returns
// to this app. Only retries look for the dialog: an unmatched check waits several seconds, which
// would slow down every passing run.
const retryAfterSystemDialogs = (steps) => [
  `- evalScript: \${output.retrying = false}`,
  '- retry:',
  '    maxRetries: 2',
  '    commands:',
  ...[
    '- runFlow:',
    '    when:',
    `      true: \${output.retrying}`,
    '    commands:',
    '      - runFlow:',
    '          when:',
    `            visible: ${JSON.stringify(".*isn't responding")}`,
    '          commands:',
    '            - tapOn: Wait',
    `- evalScript: \${output.retrying = true}`,
    ...steps,
  ].map((line) => `      ${line}`),
];

/** Generate the Maestro flow from the same fixture list the app renders. */
export function createFlow(platform, {clearState = true} = {}) {
  const runCase = platform === 'android' ? retryAfterSystemDialogs : (steps) => steps;
  const lines = [
    'appId: dev.qrcodesdk.nativeexample',
    '---',
    '- launchApp:',
    `    clearState: ${clearState}`,
  ];
  // Every case starts by selecting its fixture, which resets the preview, so a retry can repeat it.
  for (const fixture of fixtures) {
    lines.push(
      ...runCase([
        ...scrollTo(`select-${fixture.id}`, 'UP'),
        `- tapOn: {id: ${JSON.stringify(`select-${fixture.id}`)}}`,
        ...screenshot(fixture.label, fixture.id),
        ...(isImage(fixture)
          ? [
              ...scrollTo('export-image', 'DOWN'),
              '- tapOn: {id: export-image}',
              // The preview replaces the live component with the exported data URL.
              ...scrollTo('exported-image', 'UP'),
              ...screenshot(`${fixture.label} exported`, `${fixture.id}-export`),
            ]
          : []),
      ]),
    );
  }
  lines.push(
    ...runCase([
      ...scrollTo(`select-${updatedFixture.id}`, 'UP'),
      `- tapOn: {id: ${JSON.stringify(`select-${updatedFixture.id}`)}}`,
      ...scrollTo('update-payload', 'DOWN'),
      '- tapOn: {id: update-payload}',
      ...scrollTo(`select-${updatedFixture.id}`, 'UP'),
      ...screenshot(`${updatedFixture.label} updated`, `${updatedFixture.id}-updated`),
    ]),
  );
  return lines.join('\n') + '\n';
}
