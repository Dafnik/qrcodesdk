import * as core from '@qrcodesdk/core';
import * as errorApi from '@qrcodesdk/core/error';
import {kanji} from '@qrcodesdk/core/kanji';
import * as matrixApi from '@qrcodesdk/core/matrix';
import {microQR} from '@qrcodesdk/core/micro';
import * as payload from '@qrcodesdk/core/payload';
import {rMQR} from '@qrcodesdk/core/rmqr';
import {automaticSegmenter} from '@qrcodesdk/core/segmenter';
import {structuredAppend} from '@qrcodesdk/core/structured-append';
import * as style from '@qrcodesdk/core/style';
import * as svgApi from '@qrcodesdk/core/svg';
import * as textApi from '@qrcodesdk/core/text';

const EXPECTED_MATRIX_SIZE = 29;
const EXPECTED_MATRIX_CHECKSUM = 321386907;

function logSuccess(message) {
  globalThis.console.log(`  ✓ ${message}`);
}

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

function matrixChecksum(matrix) {
  let hash = 2166136261;

  for (const module of matrix.modules) {
    hash ^= module;
    hash = Math.imul(hash, 16777619) >>> 0;
  }

  return hash;
}

function assertMatrix(matrix) {
  assert(matrix.width === EXPECTED_MATRIX_SIZE, 'Expected a 29×29 QR code matrix');
  const length = EXPECTED_MATRIX_SIZE * EXPECTED_MATRIX_SIZE;
  assert(
    Array.isArray(matrix.modules) && matrix.modules.length === length,
    'Expected row-major QR code modules',
  );
  assert(
    Array.isArray(matrix.roles) && matrix.roles.length === length,
    'Expected row-major QR code module roles',
  );
  assert(
    matrix.modules.every((module) => module === 0 || module === 1),
    'Expected light and dark modules',
  );
  assert(
    matrixChecksum(matrix) === EXPECTED_MATRIX_CHECKSUM,
    `Expected matrix checksum ${EXPECTED_MATRIX_CHECKSUM}`,
  );
}

globalThis.console.log('Testing the installed @qrcodesdk/core package');

assert(matrixApi.qrcode === core.qrcode, 'Expected the matrix entry to export the shared builder');
logSuccess('matrix entry exposes the shared builder');

for (const [entry, exportName] of [
  [errorApi, 'QRCodeError'],
  [svgApi, 'QRCodeSVGRenderer'],
  [svgApi, 'svgCenterImage'],
  [textApi, 'QRCodeTextRenderer'],
]) {
  assert(typeof entry[exportName] === 'function', `Expected subpath export ${exportName}`);
  assert(entry[exportName] === core[exportName], `Expected a shared ${exportName}`);
}
logSuccess('error, svg, and text entries expose the shared error and renderers');

for (const exportName of ['qrcode', 'QRCodeSVGRenderer', 'QRCodeTextRenderer', 'svgCenterImage']) {
  assert(typeof core[exportName] === 'function', `Expected Core export ${exportName}`);
}
logSuccess('package exposes the qrcode builder and bundled renderers');

for (const exportName of ['alignment', 'circle', 'customShape', 'diagonal', 'finder', 'rounded']) {
  assert(typeof style[exportName] === 'function', `Expected style export ${exportName}`);
}
logSuccess('style subpath exposes the shapes, custom shapes, and the finder and alignment parts');

for (const exportName of [
  'calendarPayload',
  'vcardPayload',
  'emailPayload',
  'geoPayload',
  'gs1DigitalLinkPayload',
  'phonePayload',
  'smsPayload',
  'wifiPayload',
]) {
  assert(typeof payload[exportName] === 'function', `Expected payload export ${exportName}`);
}
logSuccess('payload subpath exposes the payload serializers');

const builder = core.qrcode('Runtime ✅ 你好').mode('octet').errorCorrectionLevel('H').mask(3);
const matrix = builder.matrix();
assertMatrix(matrix);
logSuccess('builder creates the expected 29×29 matrix and checksum');

const svg = builder.render(
  core.QRCodeSVGRenderer({
    style: {moduleSize: 2, quietZone: 1},
    accessibility: {title: 'Runtime smoke'},
  }),
);
assert(svg.includes('width="62"'), 'Expected SVG width 62');
assert(svg.includes('height="62"'), 'Expected SVG height 62');
assert(svg.includes('viewBox="0 0 31 31"'), 'Expected SVG view box 31×31');
assert(svg.includes('role="img"'), 'Expected the SVG image role');
assert(svg.includes('<title>Runtime smoke</title>'), 'Expected the SVG title element');
logSuccess('SVG renderer produces the expected size, view box, role, and title');

const styledSVG = builder.render(
  core.QRCodeSVGRenderer({
    style: {
      modules: style.rounded(),
      finder: style.finder({ring: style.circle(), color: '#ff0000'}),
    },
  }),
);
assert(styledSVG.includes('fill="#ff0000"'), 'Expected a separate finder layer');
assert(styledSVG.includes('a.5.5 0 0 1'), 'Expected rounded module arcs');
logSuccess('SVG renderer draws imported shapes and the finder part');

const text = builder.render(core.QRCodeTextRenderer({style: {moduleSize: 1, quietZone: 1}}));
const lines = text.split('\n');
assert(lines.length === 16, 'Expected terminal text to contain 16 lines');
assert(
  lines.every((line) => line.length === 31),
  'Expected every terminal line to be 31 characters',
);
logSuccess('text renderer produces the expected 16×31 terminal output');

const renderedChecksum = builder.render((renderedMatrix) => {
  assertMatrix(renderedMatrix);
  return matrixChecksum(renderedMatrix);
});
assert(
  renderedChecksum === EXPECTED_MATRIX_CHECKSUM,
  'Expected the custom renderer to receive the same matrix',
);
logSuccess('custom renderer receives the unchanged QR matrix');

globalThis.console.log('@qrcodesdk/core installed-package smoke test passed');

const mixedPayload = 'ABCD12345678901234567890abcd';
assert(
  core.qrcode(mixedPayload).mode('auto').matrix().width === 29,
  'Expected single-mode auto detection',
);
assert(
  core.qrcode(mixedPayload).mode('auto').segmenter(automaticSegmenter).matrix().width === 25,
  'Expected opt-in mixed-mode optimization',
);
logSuccess('auto mode works with and without the optional segmenter');

assert(
  core.qrcode('点茗').mode('kanji').kanji(kanji).matrix().width === 21,
  'Expected Kanji mode with the Kanji table',
);
assert(
  core.qrcode('東京タワー123').segmenter(automaticSegmenter).kanji(kanji).matrix().width === 21,
  'Expected Kanji segments from the automatic segmenter',
);
logSuccess('Kanji mode works with the opt-in Kanji table');

// The checksums belong to the segno and zint reference symbols in packages/core/tests.
for (const [name, symbol, symbolPayload, width, height, checksum] of [
  ['Micro QR', microQR(), '01234567', 13, 13, 3669562828],
  ['rMQR', rMQR(), '0741852963074', 27, 11, 944396428],
]) {
  const symbolMatrix = core.qrcode(symbolPayload).options({symbol}).matrix();
  assert(
    symbolMatrix.width === width && symbolMatrix.height === height,
    `Expected a ${width}×${height} ${name} matrix`,
  );
  assert(matrixChecksum(symbolMatrix) === checksum, `Expected ${name} matrix checksum ${checksum}`);
  logSuccess(`${name} entry creates the expected ${width}×${height} matrix and checksum`);
}

// The checksums belong to the segno reference sequence in packages/core/tests.
const sequence = structuredAppend('0741852963', {symbols: 3, mask: 0});
assert(
  sequence.map((part) => part.payload).join() === '0741,852,963',
  'Expected the payload to be split into three parts',
);
assert(
  sequence
    .map((part) => matrixChecksum(core.qrcode(part.payload).options(part.matrix).matrix()))
    .join() === '198567767,1148141877,4187479769',
  'Expected the structured append checksums',
);
logSuccess('structured append entry creates the expected sequence of three codes');

const contact = payload.vcardPayload({formattedName: 'Zoë 日本語', note: 'First\nSecond'});
const calendar = payload.calendarPayload({
  uid: 'runtime@example.com',
  timestamp: '2026-11-14T12:00:00Z',
  summary: 'Runtime',
  start: '2026-12-01T10:00:00+01:00',
  end: '2026-12-01T11:00:00+01:00',
});
assert(contact.startsWith('BEGIN:VCARD\r\nVERSION:3.0\r\n'), 'Expected a vCard wrapper');
assert(contact.includes('NOTE:First\\nSecond\r\n'), 'Expected escaped contact text');
assert(calendar.includes('DTSTART:20261201T090000Z\r\n'), 'Expected UTC calendar time');
assert(core.qrcode(contact).matrix().width > 0, 'Expected the contact to encode');
assert(core.qrcode(calendar).matrix().width > 0, 'Expected the event to encode');
logSuccess('installed contact and calendar serializers produce encodable strings');

const product = payload.gs1DigitalLinkPayload({
  gtin: '9506000134352',
  batch: 'ABC123',
  expiry: '2027-12-31',
});
assert(
  product === 'https://id.gs1.org/01/09506000134352/10/ABC123?17=271231',
  'Expected a GS1 Digital Link URI',
);
assert(core.qrcode(product).matrix().width > 0, 'Expected the GS1 Digital Link to encode');
logSuccess('installed GS1 Digital Link serializer produces an encodable URL');
