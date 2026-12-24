import type { Translator } from '@myvedicstar/localization';

import { reasonKey } from './reason-text';

/**
 * Wording for a server code that names a value (a relationship, a karaka role, an avastha). A code without wording is
 * shown as sent, never blanked: these vocabularies are versioned server data and may grow before the catalog does.
 */
export function vocabulary(translator: Translator, group: string, code: string): string {
  return translator.tDynamic(`kundali.details.${group}.${code}`, undefined, code);
}

/** A reason code as text: the chart-details reasons first, then the shared Kundali reasons. */
export function detailsReason(translator: Translator, reason: string): string {
  return translator.has(`kundali.details.reason.${reason}`)
    ? translator.tDynamic(`kundali.details.reason.${reason}`)
    : translator.t(reasonKey(reason));
}

/** Decimal degrees as D° M′ S″ (sign kept for negative values). */
export function dms(value: number): string {
  const sign = value < 0 ? '-' : '';
  let totalSeconds = Math.round(Math.abs(value) * 3600);
  const degrees = Math.floor(totalSeconds / 3600);
  totalSeconds -= degrees * 3600;
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds - minutes * 60;
  return `${sign}${degrees}° ${String(minutes).padStart(2, '0')}′ ${String(seconds).padStart(2, '0')}″`;
}

/** Degrees of sidereal time as hours, minutes and seconds of time. */
export function hms(degrees: number): string {
  let totalSeconds = Math.round((degrees / 15) * 3600) % 86400;
  const hours = Math.floor(totalSeconds / 3600);
  totalSeconds -= hours * 3600;
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds - minutes * 60;
  return `${hours}h ${String(minutes).padStart(2, '0')}m ${String(seconds).padStart(2, '0')}s`;
}

/** Signed minutes as ±M min S s (local mean time correction). */
export function signedMinutes(minutes: number): string {
  const sign = minutes < 0 ? '−' : '+';
  const totalSeconds = Math.round(Math.abs(minutes) * 60);
  return `${sign}${Math.floor(totalSeconds / 60)} min ${String(totalSeconds % 60).padStart(2, '0')} s`;
}

/** Zone offset in minutes as UTC±HH:MM. */
export function utcOffset(minutes: number): string {
  const sign = minutes < 0 ? '−' : '+';
  const abs = Math.abs(minutes);
  return `UTC${sign}${String(Math.floor(abs / 60)).padStart(2, '0')}:${String(abs % 60).padStart(2, '0')}`;
}

/** A planet name as sent by the server (`Sun`), localized when the catalog knows it. */
export function grahaName(translator: Translator, graha: string): string {
  return translator.tDynamic(`kundali.planets.planet.${graha.toLowerCase()}`, undefined, graha);
}
