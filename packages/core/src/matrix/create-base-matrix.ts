import type {QRCodeVersion} from '../types';
import {BCH_18_6, augmentBCH} from './augment-bch';
import {
  type QRCodeBaseMatrix,
  buildBaseMatrix,
  drawAlignment,
  drawFinder,
  memoizeBaseMatrix,
} from './function-patterns';
import {getSizeByVersion} from './get-size-by-version';
import {FORMAT_ROLE, TIMING_ROLE, VERSION_ROLE} from './module-roles';
import {needsVersionInfo} from './needs-version-info';
import {getAlignmentPatternPositions} from './version-config';

/**
 * Returns the function patterns and module roles of a version. Both depend only on the version, so
 * they are built once and shared. Callers must copy `modules` before writing to it.
 */
export const createBaseMatrix: (version: QRCodeVersion) => QRCodeBaseMatrix =
  /* @__PURE__ */ memoizeBaseMatrix(buildStandardBaseMatrix);

/** Builds the version-specific function patterns and role grid, leaving data modules empty. */
function buildStandardBaseMatrix(version: QRCodeVersion): QRCodeBaseMatrix {
  const n = getSizeByVersion(version);
  return buildBaseMatrix(n, n, (set) => {
    // Timing patterns first; finders, separators, and alignment patterns overwrite their crossings.
    for (let i = 0; i < n; i++) {
      set(i, 6, ~i & 1, TIMING_ROLE);
      set(6, i, ~i & 1, TIMING_ROLE);
    }

    drawFinder(set, 0, 0, n, n);
    drawFinder(set, n - 7, 0, n, n);
    drawFinder(set, 0, n - 7, n, n);

    // Alignment patterns, except where they would overlap a finder pattern.
    const positions = getAlignmentPatternPositions(version);
    const m = positions.length;
    for (let i = 0; i < m; i++) {
      const minJ = i === 0 || i === m - 1 ? 1 : 0,
        maxJ = i === 0 ? m - 1 : m;
      for (let j = minJ; j < maxJ; j++) drawAlignment(set, positions[j]!, positions[i]!);
    }

    // Format information areas, written for each mask later, and the always-dark module.
    for (let i = 0; i <= 8; i++) {
      if (i === 6) continue;
      set(8, i, 0, FORMAT_ROLE);
      set(i, 8, 0, FORMAT_ROLE);
    }
    for (let i = n - 8; i < n; i++) {
      set(8, i, 0, FORMAT_ROLE);
      set(i, 8, 0, FORMAT_ROLE);
    }
    set(8, n - 8, 1, FORMAT_ROLE);

    if (needsVersionInfo(version)) {
      const code = augmentBCH(version, BCH_18_6);
      let k = 0;
      for (let i = 0; i < 6; i++) {
        for (let j = 0; j < 3; j++) {
          const bit = (code >> k++) & 1;
          set(n - 11 + j, i, bit, VERSION_ROLE);
          set(i, n - 11 + j, bit, VERSION_ROLE);
        }
      }
    }
  });
}
