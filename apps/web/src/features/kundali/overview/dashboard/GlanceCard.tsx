import type { KundaliDashaTimeline, KundaliPlanets } from '@myvedicstar/contracts';

import { Icon } from '../../../../shared/components/Icon';
import { useTranslation, useTranslator } from '../../../../shared/i18n/I18nProvider';
import styles from './Dashboard.module.css';
import { KEY_FACT_ICON } from './keyFactIcons';
import { lordName } from './lords';

/** One fact of the card: a value, or an explicit "not available" — never a blank. */
function Fact({
  icon,
  term,
  value,
  detail,
}: {
  icon: keyof typeof KEY_FACT_ICON;
  term: string;
  value: string | undefined;
  detail?: string | undefined;
}) {
  const { t } = useTranslation();
  return (
    <div className={styles.fact}>
      <Icon name={KEY_FACT_ICON[icon]} size={22} />
      <dt className={styles.factTerm}>{term}</dt>
      <dd className={styles.factValue}>
        {value ?? <span className={styles.muted}>{t('kundali.dashboard.notAvailable')}</span>}
        {value !== undefined && detail && <span className={styles.factDetail}>{detail}</span>}
      </dd>
    </div>
  );
}

/**
 * Kundali at a glance: Lagna and its lord, the Moon's sign (Rashi) and lord, the Moon's nakshatra, pada and lord, and
 * the running Vimshottari mahadasha and antardasha as the server resolved them.
 */
export function GlanceCard({
  planets,
  dashas,
}: {
  planets: KundaliPlanets;
  dashas: KundaliDashaTimeline | null;
}) {
  const { t } = useTranslation();
  const translator = useTranslator();
  const lagna = planets.ascendant;
  const moon = planets.planets.find((row) => row.planet === 'moon');
  const [maha, antar] = dashas?.periodPath ?? [];

  const lordOf = (lord: string | undefined) =>
    lord === undefined ? undefined : t('kundali.dashboard.glance.lord', { lord });

  return (
    <section className={styles.card} aria-labelledby="kundali-glance-heading">
      <h2 className={styles.cardTitle} id="kundali-glance-heading">
        {t('kundali.dashboard.glance.title')}
      </h2>
      <dl className={styles.facts}>
        <Fact
          icon="lagna"
          term={t('kundali.dashboard.glance.lagna')}
          value={lagna?.sign}
          detail={lordOf(lordName(translator, lagna?.signLord))}
        />
        <Fact
          icon="rashi"
          term={t('kundali.dashboard.glance.rashi')}
          value={moon?.sign}
          detail={lordOf(lordName(translator, moon?.signLord))}
        />
        <Fact
          icon="nakshatra"
          term={t('kundali.dashboard.glance.nakshatra')}
          value={
            moon?.nakshatra === undefined
              ? undefined
              : moon.pada === undefined
                ? moon.nakshatra
                : t('kundali.dashboard.glance.nakshatraPada', { nakshatra: moon.nakshatra, pada: moon.pada })
          }
          detail={lordOf(lordName(translator, moon?.nakshatraLord))}
        />
        <Fact
          icon="dasha"
          term={t('kundali.dashboard.glance.dasha')}
          value={
            maha === undefined
              ? undefined
              : antar === undefined
                ? maha.lord
                : t('kundali.dashboard.glance.dashaPair', { maha: maha.lord, antar: antar.lord })
          }
        />
      </dl>
    </section>
  );
}
