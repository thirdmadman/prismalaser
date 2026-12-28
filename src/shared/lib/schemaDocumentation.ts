/**
 * The Prisma engine reports `///` doc comments through DMMF `documentation` as
 * a newline-joined string (no `///` prefixes). Prismalaser ALSO stores its own
 * position markers there (`@Prismalaser.position(...)`), so the raw string must
 * never be rendered as user-facing documentation — internal markers would show
 * up as doc text. This strips every marker line and returns what the user
 * actually wrote, or `undefined` when nothing human-readable remains.
 */
const MARKER_LINE = /^\s*(\/\/\/?)?\s*@Prismalaser\./;

export const stripSchemaMarkers = (documentation?: string): string | undefined => {
  if (!documentation) {
    return undefined;
  }

  const cleaned = documentation
    .split('\n')
    .filter((line) => !MARKER_LINE.test(line))
    .join('\n')
    .trim();

  return cleaned.length > 0 ? cleaned : undefined;
};
