/**
 * A growable byte array that also writes bits. Values are stored modulo 256, so only their low byte
 * is kept. The encoders share one class, because methods on one object shape stay fast.
 */
export class BitWriter {
  bytes = new Uint8Array(4096);
  length = 0;
  /** Bits that wait for the next byte, and how many there are. */
  bits = 0;
  count = 0;

  constructor(bytes: readonly number[] = []) {
    for (const byte of bytes) this.push(byte);
  }

  push(byte: number): void {
    if (this.length === this.bytes.length) {
      const grown = new Uint8Array(this.length * 2);
      grown.set(this.bytes);
      this.bytes = grown;
    }
    this.bytes[this.length++] = byte;
  }

  /**
   * Writes `count` bits of `value` least significant bit first, as Deflate, WebP, and GIF LZW
   * streams are read. Returns how many bits wait for the next byte. Writing 7 zero bits flushes the
   * last byte, padded with zeros.
   */
  write(value: number, count: number): number {
    this.bits |= value << this.count;
    for (this.count += count; this.count > 7; this.count -= 8) {
      this.push(this.bits);
      this.bits >>>= 8;
    }
    return this.count;
  }

  /** Returns the bytes. Bits that wait for the next byte are left out. */
  finish(): Uint8Array {
    return this.bytes.slice(0, this.length);
  }
}
