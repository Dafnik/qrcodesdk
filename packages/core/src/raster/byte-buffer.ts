/** A growable byte array. Values are stored modulo 256, so only their low byte is kept. */
export class ByteBuffer {
  private bytes: Uint8Array;
  length = 0;

  constructor(capacity = 4096) {
    this.bytes = new Uint8Array(capacity);
  }

  push(value: number): void {
    this.reserve(1);
    this.bytes[this.length++] = value;
  }

  pushBytes(values: ArrayLike<number>): void {
    this.reserve(values.length);
    this.bytes.set(values, this.length);
    this.length += values.length;
  }

  toUint8Array(): Uint8Array {
    return this.bytes.slice(0, this.length);
  }

  private reserve(count: number): void {
    if (this.length + count > this.bytes.length) {
      const bytes = new Uint8Array((this.length + count) * 2);
      bytes.set(this.bytes);
      this.bytes = bytes;
    }
  }
}

// Byte order helpers for container headers. They are functions rather than methods so that each
// encoder bundles only the ones it uses.

export function pushUint16LE(output: ByteBuffer, value: number): void {
  output.pushBytes([value, value >>> 8]);
}

export function pushUint16BE(output: ByteBuffer, value: number): void {
  output.pushBytes([value >>> 8, value]);
}

export function pushUint32LE(output: ByteBuffer, value: number): void {
  output.pushBytes([value, value >>> 8, value >>> 16, value >>> 24]);
}

export function pushUint32BE(output: ByteBuffer, value: number): void {
  output.pushBytes([value >>> 24, value >>> 16, value >>> 8, value]);
}

/** Pushes one byte per character, such as a signature or chunk type. */
export function pushASCII(output: ByteBuffer, text: string): void {
  for (let index = 0; index < text.length; index++) output.push(text.charCodeAt(index));
}
