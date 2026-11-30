import {DATA_ROLE} from './module-roles';
import type {QRCodeCodewords} from './types';

/**
 * Fills the data modules in two-module columns from the right, starting upward at the bottom-right
 * corner and skipping the vertical timing pattern in column 6. The size of code words should be no
 * more than available bits, and remaining bits are padded to 0 (cf. JIS X 0510:2004 sec 8.7.3).
 */
export function fillDataInMatrix(
  modules: Uint8Array,
  roles: Readonly<Uint8Array>,
  n: number,
  buffer: QRCodeCodewords,
): Uint8Array {
  let k = 0,
    up = true,
    // The current code word, shifted left once per placed bit, so bit 7 is the next module.
    codeword = buffer[0]!;
  const place = (index: number) => {
    if (roles[index] === DATA_ROLE) {
      modules[index] = (codeword >> 7) & 1;
      // Remainder bits after the last code word are 0.
      codeword = ++k & 7 ? codeword << 1 : (buffer[k >> 3] ?? 0);
    }
  };
  for (let column = n - 1; column > 0; column -= 2, up = !up) {
    // Left of the vertical timing pattern, the column pairs start one column further left.
    const right = column > 6 ? column : column - 1;
    const rowStep = up ? -n : n;
    for (let row = 0, index = (up ? n - 1 : 0) * n + right; row < n; row++, index += rowStep) {
      place(index);
      place(index - 1);
    }
  }
  return modules;
}
