import type { Planet } from '@myvedicstar/contracts';
import type { Translator } from '@myvedicstar/localization';

import { planetLabel } from '../../planets/vocabulary';

/** A planet id as its display name; undefined stays undefined so the caller decides how to state an absence. */
export const lordName = (translator: Translator, planet: Planet | undefined): string | undefined =>
  planet === undefined ? undefined : planetLabel(translator, planet);
