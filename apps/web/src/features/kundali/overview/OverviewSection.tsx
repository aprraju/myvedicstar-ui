import type { KundaliOverview } from '@myvedicstar/contracts';

import { useTranslation } from '../../../shared/i18n/I18nProvider';
import { AstroDetails } from './AstroDetails';
import { BirthDetails } from './BirthDetails';
import styles from './Overview.module.css';

/**
 * KUN-03/04 overview as a section of the Kundali page. OverviewPage is the standalone form with its own h1 and
 * breadcrumb; inside the Kundali page the page already owns the h1, so this renders the same two sections and the
 * conventions line without repeating them.
 */
export function OverviewSection({ overview }: { overview: KundaliOverview }) {
  const { t } = useTranslation();

  return (
    <>
      <BirthDetails details={overview.birthDetails} />
      <AstroDetails overview={overview} />
      <p className={styles.conventions}>
        {t('kundali.overview.conventions', {
          ephemeris: overview.conventions.ephemerisProvider,
          version: overview.conventions.ephemerisVersion,
          ayanamsa: overview.conventions.ayanamsa,
          houseSystem: overview.conventions.houseSystem,
        })}
      </p>
    </>
  );
}
