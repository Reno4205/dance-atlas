/**
 * Formats a style's year for compact badges and search results.
 * Prioritizes explicit `displayYearShort` (so styles whose origin predates their
 * layout anchor show true periods like "19c末" / "16–19c"), falls back to
 * "古源" / "Ancient" for pre-1900 root anchors, and otherwise returns the numeric year.
 */
export function formatCompactYear(
  style: { year: number; displayYearShort?: string },
  isEn: boolean,
): string {
  if (style.displayYearShort) return style.displayYearShort;
  if (style.year < 1900) return isEn ? 'Ancient' : '古源';
  return String(style.year);
}
