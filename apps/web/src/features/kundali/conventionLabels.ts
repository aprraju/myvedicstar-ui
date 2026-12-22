import type { Translator } from '@myvedicstar/localization';

/**
 * Display labels for calculation convention codes (ephemeris provider, ayanamsa, house system).
 *
 * The API sends engine codes such as `analytical`, `lahiri` or `WholeSign`. A code is looked up after normalising it
 * (lower-cased, non-alphanumerics removed), so the spellings different endpoints use share one label. A code the
 * catalog does not know is returned verbatim: a new convention must stay visible, not be hidden for want of a label.
 */
type ConventionKind = 'ephemeris' | 'ayanamsa' | 'houseSystem';

function conventionCode(code: string): string {
  return code.toLowerCase().replace(/[^a-z0-9]/g, '');
}

export function conventionLabel(translator: Translator, kind: ConventionKind, code: string): string {
  return translator.tDynamic(`kundali.conventions.${kind}.${conventionCode(code)}`, undefined, code);
}

/**
 * The ephemeris named once. Several providers report their own name as their version (`analytical` / `analytical`);
 * printing both read as "analytical analytical", so the version is only added when it says something new.
 */
export function ephemerisLabel(translator: Translator, provider: string, version: string): string {
  const ephemeris = conventionLabel(translator, 'ephemeris', provider);
  if (conventionCode(version) === conventionCode(provider)) return ephemeris;
  return translator.t('kundali.conventions.ephemerisWithVersion', { ephemeris, version });
}
