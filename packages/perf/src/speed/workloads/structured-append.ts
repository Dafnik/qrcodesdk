import {kanji} from '@qrcodesdk/core/kanji';
import {qrcode} from '@qrcodesdk/core/matrix';
import {automaticSegmenter} from '@qrcodesdk/core/segmenter';
import {structuredAppend} from '@qrcodesdk/core/structured-append';

import {ALPHANUMERIC_PAYLOADS, type WorkloadGroup, payloadOf, workload} from '../workload.ts';

const mixed = 'LOT 20261229 東京タワー, 12345678901234567890. '.repeat(40);
const largest = payloadOf('0123456789', 16 * 7083);

export const group: WorkloadGroup = {
  id: 'structured-append',
  workloads: [
    workload({
      id: 'structured-append/split-4',
      title: 'Split a version 40 payload into 4 parts',
      features: ['structured-append'],
      run: () => structuredAppend(ALPHANUMERIC_PAYLOADS[40], {symbols: 4}),
    }),
    workload({
      id: 'structured-append/split-segments',
      title: 'Split mixed segments into 4 parts',
      features: ['structured-append', 'segmenter', 'kanji'],
      run: () => structuredAppend(mixed, {symbols: 4, segmenter: automaticSegmenter, kanji}),
    }),
    workload({
      id: 'structured-append/split-largest',
      title: 'Split the largest payload into 16 parts',
      features: ['structured-append'],
      run: () => structuredAppend(largest, {version: 40, errorCorrectionLevel: 'L'}),
    }),
    workload({
      id: 'structured-append/matrix-4',
      title: 'Split into 4 parts and generate their matrices',
      features: ['matrix', 'structured-append'],
      run: () =>
        structuredAppend(ALPHANUMERIC_PAYLOADS[40], {symbols: 4}).map((part) =>
          qrcode(part.payload).options(part.matrix).matrix(),
        ),
    }),
  ],
};
