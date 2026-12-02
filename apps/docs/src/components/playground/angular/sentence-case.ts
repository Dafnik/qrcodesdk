/** Format a lowercase, dash-separated option value (for example `extra-rounded`) as a label. */
export function sentenceCase(value: unknown): string {
  const label = String(value).replaceAll('-', ' ');
  return label.charAt(0).toUpperCase() + label.slice(1);
}
