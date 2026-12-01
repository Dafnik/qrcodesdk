import {readFile} from 'node:fs/promises';

/**
 * Reads a JSON report. Returns `undefined` only when the file does not exist. Any other read
 * error and invalid JSON throw, so a corrupt baseline is not mistaken for a missing one.
 */
export async function readReportIfExists<T>(file: string): Promise<T | undefined> {
  let content: string;
  try {
    content = await readFile(file, 'utf8');
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return undefined;
    throw error;
  }
  try {
    return JSON.parse(content) as T;
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    throw new Error(`${file} is not valid JSON (${reason}). Delete or regenerate it.`);
  }
}
