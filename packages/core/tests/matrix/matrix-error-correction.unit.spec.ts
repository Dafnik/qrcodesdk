import {describe, expect, test} from 'vite-plus/test';

import {BCH_15_5, BCH_18_6, augmentBCH} from '../../src/matrix/augment-bch';
import {augmentECCs} from '../../src/matrix/augment-eccs';
import {calculateECC} from '../../src/matrix/calculate-ecc';
import {getGF256GeneratorPolynomials} from './helpers';

describe('error correction helpers', () => {
  test('augments BCH format and version codes', () => {
    expect(augmentBCH(0b01000, BCH_15_5)).toBe(0b10001111010110);
    expect(augmentBCH(7, BCH_18_6)).toBe(0b0111110010010100);
  });

  test('calculates Reed-Solomon ECC words', () => {
    const generatorPolynomials = getGF256GeneratorPolynomials();

    expect(calculateECC([32, 91, 11, 120, 209, 114, 220], generatorPolynomials[10])).toEqual([
      250, 65, 36, 91, 41, 102, 76, 98, 187, 105,
    ]);
  });

  test('interleaves data and ECC blocks', () => {
    const generatorPolynomials = getGF256GeneratorPolynomials();

    expect(augmentECCs([1, 2, 3, 4, 5], 2, generatorPolynomials[2])).toEqual([
      1, 3, 2, 4, 5, 1, 2, 2, 0,
    ]);
  });
});
