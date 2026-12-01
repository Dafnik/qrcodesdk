import {ByteBuffer} from './byte-buffer';

/** Writes bits least significant bit first, as Deflate, WebP, and GIF LZW streams are read. */
export class BitWriter {
  private readonly buffer = new ByteBuffer();
  private bits = 0;
  private count = 0;

  write(value: number, count: number): void {
    this.bits |= value << this.count;
    this.count += count;
    while (this.count >= 8) {
      this.buffer.push(this.bits & 0xff);
      this.bits >>>= 8;
      this.count -= 8;
    }
  }

  /** Pads the current byte with zero bits and appends whole bytes. */
  writeBytes(values: ArrayLike<number>): void {
    this.align();
    this.buffer.pushBytes(values);
  }

  /** Pads the current byte with zero bits. */
  align(): void {
    if (this.count > 0) this.buffer.push(this.bits & 0xff);
    this.bits = 0;
    this.count = 0;
  }

  finish(): Uint8Array {
    this.align();
    return this.buffer.toUint8Array();
  }
}
