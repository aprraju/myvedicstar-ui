/** Degrees within a sign as degrees, minutes and seconds: 18.42 → 18°25′12″. Truncates; never rounds into 30°. */
export function dms(degrees: number): string {
  const totalSeconds = Math.floor(degrees * 3600 + 1e-6);
  const d = Math.floor(totalSeconds / 3600);
  const m = Math.floor((totalSeconds % 3600) / 60);
  const s = totalSeconds % 60;
  return `${d}°${String(m).padStart(2, '0')}′${String(s).padStart(2, '0')}″`;
}

/** Days in a Vimshottari year, the convention the server builds its periods with (365.25). */
const DASHA_YEAR_DAYS = 365.25;

/** A span between two server instants as years, months and days of a Vimshottari year (12 equal months). */
export function dashaSpan(startUtc: string, endUtc: string): { years: number; months: number; days: number } {
  const days = (Date.parse(endUtc) - Date.parse(startUtc)) / 86_400_000;
  const years = Math.floor(days / DASHA_YEAR_DAYS);
  const afterYears = days - years * DASHA_YEAR_DAYS;
  const months = Math.floor(afterYears / (DASHA_YEAR_DAYS / 12));
  const rest = Math.floor(afterYears - months * (DASHA_YEAR_DAYS / 12));
  return { years, months, days: rest };
}
