import assert from 'node:assert/strict';
import {Buffer} from 'node:buffer';
import {existsSync, mkdirSync, readFileSync, writeFileSync} from 'node:fs';
import {dirname} from 'node:path';
import process from 'node:process';

/** Set to `1` to rewrite tracked file snapshots instead of comparing with them. */
export const UPDATE_FILE_SNAPSHOTS = 'UPDATE_FILE_SNAPSHOTS';

/**
 * Compares text or bytes with a tracked snapshot file. With `UPDATE_FILE_SNAPSHOTS=1`, it writes
 * the file first.
 */
export function expectFileSnapshot(actual: string | Uint8Array, snapshotPath: string): void {
  if (process.env[UPDATE_FILE_SNAPSHOTS] === '1') {
    mkdirSync(dirname(snapshotPath), {recursive: true});
    writeFileSync(snapshotPath, actual);
  }

  if (!existsSync(snapshotPath)) {
    throw new Error(
      `Snapshot does not exist: ${snapshotPath}. Run with ${UPDATE_FILE_SNAPSHOTS}=1 to create it.`,
    );
  }

  if (typeof actual === 'string') {
    assert.equal(actual, readFileSync(snapshotPath, 'utf8'));
    return;
  }
  const expected = readFileSync(snapshotPath);
  assert.ok(
    Buffer.from(actual.buffer, actual.byteOffset, actual.byteLength).equals(expected),
    `Snapshot mismatch: ${snapshotPath} (${actual.byteLength} bytes, expected ${expected.byteLength})`,
  );
}
