import type {QRCodeMask} from '../types';

// Flipped columns by mask and row, as `step << 6 | columns`: bit j of `columns` flips columns j,
// j + step, and so on. Every mask predicate (JIS X 0510:2004 Table 20) repeats every 12 rows and 6
// columns, and the step is the shortest period of the row: 1, 2, 3, or 6.
// Entries need nine bits to hold a step of 6 above the six column bits.
let flips: Uint16Array | undefined;

/**
 * Applies a QR mask to the data modules of a matrix.
 */
export function applyMaskToMatrix(
  modules: Uint8Array,
  roles: Readonly<Uint8Array>,
  n: number,
  mask: QRCodeMask,
): Uint8Array {
  // Small symbols benefit from skipping table setup and writes to function modules.
  // Larger symbols use the branchless table loop below.
  if (mask < 3 && n < 64) {
    const rowStep = mask === 1 ? 2 : 1;
    const columnStep = mask === 2 ? 3 : mask === 0 ? 2 : 1;
    for (let i = 0; i < n; i += rowStep) {
      for (let j = mask === 0 ? i & 1 : 0; j < n; j += columnStep) {
        const index = i * n + j;
        if (roles[index] === 0) modules[index]! ^= 1;
      }
    }
    return modules;
  }

  flips ??= createFlips();
  for (let i = 0; i < n; i++) {
    const entry = flips[mask * 12 + (i % 12)]!;
    for (let j = 0, columns = entry & 63; columns; j++, columns >>= 1) {
      for (
        let index = i * n + j, end = i * n + n;
        columns & 1 && index < end;
        index += entry >> 6
      ) {
        // Only data modules (role 0) are masked: `role - 1 >>> 31` is 1 for them and 0 otherwise.
        modules[index]! ^= (roles[index]! - 1) >>> 31;
      }
    }
  }
  return modules;
}

// The columns 0 to 5 that each mask flips in rows 0 to 11 (JIS X 0510:2004 Table 20), as bits offset
// by 48: bit j is set when the mask condition holds for row i and column j. Mask 0 flips where
// (i + j) mod 2 = 0, 1 where i mod 2 = 0, 2 where j mod 3 = 0, 3 where (i + j) mod 3 = 0, 4 where
// (floor(i / 2) + floor(j / 3)) mod 2 = 0, 5 where (i j) mod 2 + (i j) mod 3 = 0, 6 where
// ((i j) mod 2 + (i j) mod 3) mod 2 = 0, and 7 where ((i + j) mod 2 + (i j) mod 3) mod 2 = 0.
const MASK_COLUMNS =
  // cspell:disable-next-line
  'EZEZEZEZEZEZo0o0o0o0o0o09999999999999TB9TB9TB9TB77hh77hh77hho19E91o19E91o7KE]ao7KE]aEhaZ7>EhaZ7>';

function createFlips(): Uint16Array {
  const result = new Uint16Array(96);
  for (let row = 0; row < 96; row++) {
    const columns = MASK_COLUMNS.charCodeAt(row) - 48;
    // The shortest step whose first columns repeat across all 6.
    let step = 1;
    while (6 % step || ((columns >> step) ^ columns) & ((1 << (6 - step)) - 1)) step++;
    result[row] = (step << 6) | (columns & ((1 << step) - 1));
  }
  return result;
}
