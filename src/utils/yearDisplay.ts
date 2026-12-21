/**
 * Formats a style's numeric year for compact badges and search results.
 * Root traditions anchored before 1900 (e.g., West African Yoruba / Orishas)
 * represent centuries-to-millennia lineages rather than exact birth years.
 */
export function formatCompactYear(year: number, isEn: boolean): string {
  if (year < 1900) return isEn ? 'Ancient' : '古源';
  return String(year);
}
