/** `123°04′05″` for a 0..360 longitude, truncated (not rounded) to whole arcseconds so a value never crosses into
 * the next sub on the page when it has not in the data. */
export function dms(longitude: number): string {
  const total = Math.floor(longitude * 3600 + 1e-6);
  const degrees = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = total % 60;
  return `${degrees}°${String(minutes).padStart(2, '0')}′${String(seconds).padStart(2, '0')}″`;
}

/** Degrees and minutes within the sign: `14°07′`. */
export function inSign(longitude: number): string {
  const within = longitude % 30;
  const total = Math.floor(within * 60 + 1e-6);
  return `${Math.floor(total / 60)}°${String(total % 60).padStart(2, '0')}′`;
}
