import type { KundaliOverview } from '@myvedicstar/contracts';
import { conventionLabel, ephemerisLabel } from '@myvedicstar/kundali-model/convention-labels';

import { useTranslation, useTranslator } from '../../../shared/i18n/I18nProvider';
import styles from './Overview.module.css';

/** The conventions the overview was calculated with, as readable labels rather than engine codes. */
export function ConventionsLine({ conventions }: { conventions: KundaliOverview['conventions'] }) {
  const { t } = useTranslation();
  const translator = useTranslator();

  return (
    <p className={styles.conventions} data-testid="overview-conventions">
      {t('kundali.overview.conventions', {
        ephemeris: ephemerisLabel(translator, conventions.ephemerisProvider, conventions.ephemerisVersion),
        ayanamsa: conventionLabel(translator, 'ayanamsa', conventions.ayanamsa),
        houseSystem: conventionLabel(translator, 'houseSystem', conventions.houseSystem),
      })}
    </p>
  );
}
