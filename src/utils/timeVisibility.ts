export const MIN_TIMELINE_YEAR = 1900;

export type TimeMode = 'all' | 'cumulative' | 'window';

/**
 * Unified visibility rule shared by the Globe pins, arcs, search, and radial
 * constellation so all views agree on which styles belong in the active era.
 */
export function isStyleVisibleAtTime(
  year: number,
  timeMode: TimeMode,
  activeYear: number | null,
): boolean {
  if (timeMode === 'all' || activeYear === null) return true;
  if (timeMode === 'cumulative') {
    return year <= activeYear;
  }
  if (year < MIN_TIMELINE_YEAR && activeYear <= MIN_TIMELINE_YEAR + 8) return true;
  return Math.abs(year - activeYear) <= 8;
}
