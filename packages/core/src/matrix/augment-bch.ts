/**
 * A shortened BCH code over GF(2): `dataBits` data bits followed by `checkBits` check bits, the
 * remainder of dividing by `generator`. The generator includes the 1 bit for the highest degree.
 */
export type QRCodeBCHCode = {
  readonly dataBits: number;
  readonly checkBits: number;
  readonly generator: number;
};

/**
 * BCH(15,5) with the generator x^10+x^8+x^5+x^4+x^2+x+1, for the format information of QR and
 * Micro QR codes (JIS X 0510:2004 Appendix C).
 */
export const BCH_15_5: QRCodeBCHCode = {dataBits: 5, checkBits: 10, generator: 0x537};

/**
 * BCH(18,6) with the generator x^12+x^11+x^10+x^9+x^8+x^5+x^2+1, for the version information of QR
 * codes (JIS X 0510:2004 Appendix D) and the format information of rMQR codes.
 */
export const BCH_18_6: QRCodeBCHCode = {dataBits: 6, checkBits: 12, generator: 0x1f25};

/** XOR mask of QR code format information (JIS X 0510:2004 8.9). */
export const FORMAT_INFORMATION_MASK = 0x5412;

/** XOR mask of Micro QR code format information (ISO/IEC 18004:2015 7.9.2). */
export const MICRO_FORMAT_INFORMATION_MASK = 0x4445;

/**
 * Returns `value` followed by its BCH check bits. Unlike `calculateECC`, both are plain binary
 * numbers.
 */
export function augmentBCH(value: number, {dataBits, checkBits, generator}: QRCodeBCHCode): number {
  let modulus = value << checkBits;
  for (let i = dataBits - 1; i >= 0; --i) {
    if ((modulus >> (checkBits + i)) & 1) modulus ^= generator << i;
  }
  return (value << checkBits) | modulus;
}
