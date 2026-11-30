/** Returns the number of bytes that UTF-8 encodes a Unicode code point in. */
export function getUTF8ByteLength(codePoint: number): number {
  return codePoint < 0x80 ? 1 : codePoint < 0x800 ? 2 : codePoint < 0x10000 ? 3 : 4;
}
