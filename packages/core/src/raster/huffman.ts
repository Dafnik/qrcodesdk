import type {BitWriter} from './bit-writer';

/** The longest code that Deflate and WebP (VP8L) allow. */
export const MAX_CODE_LENGTH = 15;
/** The longest code in the code length code, which codes the other code lengths. */
export const MAX_CODE_LENGTH_CODE_LENGTH = 7;

/**
 * Builds Huffman code lengths of at most `limit` bits. Rare symbols are given larger weights until
 * the tree fits.
 */
export function huffmanCodeLengths(histogram: Uint32Array, limit: number): Uint8Array {
  const lengths = new Uint8Array(histogram.length);
  const symbols: number[] = [];
  for (let symbol = 0; symbol < histogram.length; symbol++) {
    if (histogram[symbol]! > 0) symbols.push(symbol);
  }
  if (symbols.length <= 1) {
    if (symbols.length === 1) lengths[symbols[0]!] = 1;
    return lengths;
  }

  const leafCount = symbols.length;
  const nodeCount = 2 * leafCount - 1;
  for (let minimum = 1; ; minimum *= 2) {
    const weights = symbols.map((symbol) => Math.max(histogram[symbol]!, minimum));
    const order = symbols.map((_, index) => index);
    order.sort((left, right) => weights[left]! - weights[right]! || left - right);
    const nodeWeights = new Float64Array(nodeCount);
    order.forEach((leaf, index) => (nodeWeights[index] = weights[leaf]!));
    const parents = new Int32Array(nodeCount);
    // Leaves and merged nodes are each already sorted by weight, so two queues replace a heap.
    let nextLeaf = 0;
    let nextInternal = leafCount;
    let next = leafCount;
    const take = () =>
      nextLeaf < leafCount &&
      (nextInternal >= next || nodeWeights[nextLeaf]! <= nodeWeights[nextInternal]!)
        ? nextLeaf++
        : nextInternal++;
    for (; next < nodeCount; next++) {
      const left = take();
      const right = take();
      nodeWeights[next] = nodeWeights[left]! + nodeWeights[right]!;
      parents[left] = parents[right] = next;
    }
    const depths = new Uint16Array(nodeCount);
    let maximum = 0;
    for (let node = nodeCount - 2; node >= 0; node--) {
      depths[node] = depths[parents[node]!]! + 1;
      if (node < leafCount) maximum = Math.max(maximum, depths[node]!);
    }
    if (maximum <= limit) {
      for (let index = 0; index < leafCount; index++) {
        lengths[symbols[order[index]!]!] = depths[index]!;
      }
      return lengths;
    }
  }
}

/**
 * Assigns canonical codes to code lengths of at most 15 bits, bit-reversed because Deflate and
 * WebP bitstreams are read least significant bit first.
 */
export function reversedCanonicalCodes(lengths: Uint8Array): Uint16Array {
  const counts = new Uint16Array(MAX_CODE_LENGTH + 1);
  for (const length of lengths) if (length !== 0) counts[length]!++;
  const nextCodes = new Uint16Array(MAX_CODE_LENGTH + 1);
  for (let bits = 1, code = 0; bits <= MAX_CODE_LENGTH; bits++) {
    code = (code + counts[bits - 1]!) << 1;
    nextCodes[bits] = code;
  }
  const codes = new Uint16Array(lengths.length);
  for (let symbol = 0; symbol < lengths.length; symbol++) {
    const length = lengths[symbol]!;
    if (length === 0) continue;
    const code = nextCodes[length]!++;
    let reversed = 0;
    for (let bit = 0; bit < length; bit++) reversed |= ((code >>> bit) & 1) << (length - 1 - bit);
    codes[symbol] = reversed;
  }
  return codes;
}

/** Code length symbols as pairs of symbol and repeat count, and how often each symbol occurs. */
export type CodeLengthTokens = readonly [tokens: readonly number[], frequencies: Uint32Array];

/**
 * Run-length encodes code lengths with the code length alphabet that Deflate and WebP (VP8L)
 * share: 0 to 15 are lengths, 16 repeats a non-zero length 3 to 6 times, 17 repeats zero 3 to 10
 * times, and 18 repeats zero 11 to 138 times.
 *
 * In Deflate, 16 repeats the previous length, so every run of a non-zero length writes it first.
 * In VP8L, 16 repeats the last non-zero length, which starts at 8, so with `repeatsLastNonZero` a
 * run that continues it is written with repeats only.
 */
export function runLengthCodeLengths(
  lengths: Uint8Array,
  repeatsLastNonZero: boolean,
): CodeLengthTokens {
  const tokens: number[] = [];
  // A run never equals the previous length, so Deflate never matches -1.
  let previous = repeatsLastNonZero ? 8 : -1;
  for (let index = 0; index < lengths.length;) {
    const length = lengths[index]!;
    let run = 1;
    while (index + run < lengths.length && lengths[index + run] === length) run++;
    index += run;
    if (length === 0) {
      while (run >= 11) {
        const repeat = Math.min(run, 138);
        tokens.push(18, repeat - 11);
        run -= repeat;
      }
      if (run >= 3) {
        tokens.push(17, run - 3);
        run = 0;
      }
    } else {
      if (length !== previous) {
        tokens.push(length, 0);
        if (repeatsLastNonZero) previous = length;
        run--;
      }
      while (run >= 3) {
        const repeat = Math.min(run, 6);
        tokens.push(16, repeat - 3);
        run -= repeat;
      }
    }
    for (; run > 0; run--) tokens.push(length, 0);
  }

  const frequencies = new Uint32Array(19);
  for (let index = 0; index < tokens.length; index += 2) frequencies[tokens[index]!]!++;
  return [tokens, frequencies];
}

/** The number of extra bits after a code length symbol. */
export function repeatBits(symbol: number): number {
  return symbol === 16 ? 2 : symbol === 17 ? 3 : symbol === 18 ? 7 : 0;
}

/**
 * Returns how many code length code lengths are written in `order`: trailing zeros are left out,
 * but at least 4 are written.
 */
export function codeLengthCodeCount(codeLengths: Uint8Array, order: readonly number[]): number {
  let count = order.length;
  while (count > 4 && codeLengths[order[count - 1]!] === 0) count--;
  return count;
}

/** Writes the count of code length code lengths in 4 bits, then each length in 3 bits. */
export function writeCodeLengthCode(
  writer: BitWriter,
  codeLengths: Uint8Array,
  order: readonly number[],
  count = codeLengthCodeCount(codeLengths, order),
): void {
  writer.write(count - 4, 4);
  for (let index = 0; index < count; index++) writer.write(codeLengths[order[index]!]!, 3);
}

/** Writes run-length encoded code lengths with their code and extra bits. */
export function writeCodeLengthTokens(
  writer: BitWriter,
  tokens: readonly number[],
  codes: Uint16Array,
  lengths: Uint8Array,
): void {
  for (let index = 0; index < tokens.length; index += 2) {
    const symbol = tokens[index]!;
    writer.write(codes[symbol]!, lengths[symbol]!);
    writer.write(tokens[index + 1]!, repeatBits(symbol));
  }
}
