import type { KundaliBasicDetails, KundaliDashaTimeline, KundaliPlanets } from '@myvedicstar/contracts';
import { lordName } from '@myvedicstar/kundali-model/lords';
import type { ReactNode } from 'react';

import { Icon } from '../../../../shared/components/Icon';
import { useTranslation, useTranslator } from '../../../../shared/i18n/I18nProvider';
import { CardHead } from '../../tone/CardHead';
import { KEY_FACT_ICON } from './keyFactIcons';
import styles from './KundaliGlance.module.css';

/** One fact of the card: a value, "…" while it loads, or an explicit "not available" — never a blank. */
function Fact({
  icon,
  term,
  value,
  detail,
  loading,
}: {
  icon: keyof typeof KEY_FACT_ICON;
  term: string;
  value: string | null | undefined;
  detail?: string | undefined;
  loading: boolean;
}) {
  const { t } = useTranslation();
  return (
    <div className={styles.fact}>
      <Icon name={KEY_FACT_ICON[icon]} size={20} />
      <dt className={styles.term}>{term}</dt>
      <dd className={styles.value}>
        {value || <span className={styles.muted}>{loading ? '…' : t('kundali.dashboard.notAvailable')}</span>}
        {value && detail && <span className={styles.detail}> {detail}</span>}
      </dd>
    </div>
  );
}

/**
 * Kundali at a glance: Lagna and its lord, the Moon's sign (Rashi) and lord, the Moon's nakshatra, pada and lord, the
 * running Vimshottari mahadasha and antardasha as the server resolved them, and the birth data the chart is cast for,
 * written as on the Basic details page.
 */
export function GlanceCard({
  planets,
  dashas,
  birth,
  loading,
  action,
}: {
  planets: KundaliPlanets | null;
  dashas: KundaliDashaTimeline | null;
  birth: KundaliBasicDetails['birth'] | null;
  loading: { planets: boolean; dashas: boolean; birth: boolean };
  action?: ReactNode;
}) {
  const { t } = useTranslation();
  const translator = useTranslator();
  const lagna = planets?.ascendant;
  const moon = planets?.planets.find((row) => row.planet === 'moon');
  const [maha, antar] = dashas?.periodPath ?? [];

  const lordOf = (lord: string | undefined) =>
    lord === undefined ? undefined : t('kundali.dashboard.glance.lord', { lord });

  return (
    <section className={styles.card} aria-labelledby="kundali-glance-heading">
      <CardHead
        id="kundali-glance-heading"
        title={t('kundali.dashboard.glance.title')}
        action={action}
        icon={false}
      />
      <dl className={styles.facts}>
        <Fact
          icon="lagna"
          term={t('kundali.dashboard.glance.lagna')}
          value={lagna?.sign}
          detail={lordOf(lordName(translator, lagna?.signLord))}
          loading={loading.planets}
        />
        <Fact
          icon="rashi"
          term={t('kundali.dashboard.glance.rashi')}
          value={moon?.sign}
          detail={lordOf(lordName(translator, moon?.signLord))}
          loading={loading.planets}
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
          loading={loading.planets}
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
          loading={loading.dashas}
        />
        <Fact
          icon="date"
          term={t('kundali.details.basic.date')}
          value={birth?.date}
          loading={loading.birth}
        />
        <Fact
          icon="time"
          term={t('kundali.details.basic.time')}
          value={birth?.time}
          loading={loading.birth}
        />
        <Fact
          icon="weekday"
          term={t('kundali.details.basic.weekday')}
          value={birth?.civilWeekday}
          loading={loading.birth}
        />
        <Fact
          icon="place"
          term={t('kundali.details.basic.place')}
          value={birth?.place}
          loading={loading.birth}
        />
      </dl>
    </section>
  );
}
