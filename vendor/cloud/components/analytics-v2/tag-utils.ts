/**
 * Parses a comma-separated string of tags into an array. Trims whitespace and filters out empty
 * strings.
 */
export function parseTagString(tagString: string | undefined | null): string[] {
  if (!tagString) return [];
  return tagString
    .split(',')
    .map((t) => t.trim())
    .filter((t) => t.length > 0);
}
