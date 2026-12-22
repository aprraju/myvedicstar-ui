import type { MessageKey, Translator } from '@myvedicstar/localization';

import { conventionLabel } from '../conventionLabels';

/**
 * Catalog labels for the engine's Varshaphal value paths.
 *
 * The path is the engine's address for a value and stays the row's identity; this only decides what a reader sees. A
 * path the engine adds later and this map does not know is shown verbatim rather than hidden, so a new value is never
 * dropped for want of a label.
 */
const PATH_KEYS: Readonly<Record<string, MessageKey>> = {
  'varshaphal/solar-return/instant-utc': 'kundali.varshaphal.path.returnInstant',
  'varshaphal/completed-years': 'kundali.varshaphal.path.completedYears',
  'varshaphal/natal/sun': 'kundali.varshaphal.path.natalSun',
  'varshaphal/ayanamsa': 'kundali.varshaphal.path.ayanamsa',
  'varshaphal/annual/ascendant': 'kundali.varshaphal.path.ascendant',
  'varshaphal/annual/muntha': 'kundali.varshaphal.path.muntha',
  'varshaphal/annual/year-lord': 'kundali.varshaphal.path.yearLord',
  'varshaphal/annual/sun': 'kundali.varshaphal.path.sun',
  'varshaphal/annual/moon': 'kundali.varshaphal.path.moon',
  'varshaphal/annual/mars': 'kundali.varshaphal.path.mars',
  'varshaphal/annual/mercury': 'kundali.varshaphal.path.mercury',
  'varshaphal/annual/jupiter': 'kundali.varshaphal.path.jupiter',
  'varshaphal/annual/venus': 'kundali.varshaphal.path.venus',
  'varshaphal/annual/saturn': 'kundali.varshaphal.path.saturn',
  'varshaphal/annual/rahu': 'kundali.varshaphal.path.rahu',
  'varshaphal/annual/ketu': 'kundali.varshaphal.path.ketu',
};

/** The label for a path, or the path itself when it has none. */
export function varshaphalPathLabel(path: string, t: (key: MessageKey) => string): string {
  return Object.prototype.hasOwnProperty.call(PATH_KEYS, path) ? t(PATH_KEYS[path] as MessageKey) : path;
}

/**
 * The value text for a path. Values arrive preformatted from the engine and are shown as sent, with one exception: the
 * ayanamsa row leads with the ayanamsa's code (`lahiri 24.2284°`), which is shown through the shared convention label
 * (`Lahiri 24.2284°`). An unknown code, or a value of any other shape, is left untouched.
 */
export function varshaphalValueText(path: string, value: string, translator: Translator): string {
  if (path !== 'varshaphal/ayanamsa') return value;
  const match = /^(\S+)(\s.*)?$/.exec(value);
  if (!match?.[1]) return value;
  return conventionLabel(translator, 'ayanamsa', match[1]) + (match[2] ?? '');
}
