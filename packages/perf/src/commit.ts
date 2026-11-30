/** Length of the abbreviated commit hashes in reports, comments, and checkout directories. */
export const SHORT_SHA_LENGTH = 12;

export function shortSha(sha: string): string {
  return sha.slice(0, SHORT_SHA_LENGTH);
}
