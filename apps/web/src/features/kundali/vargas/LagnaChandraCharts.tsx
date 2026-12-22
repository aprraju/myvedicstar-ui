import type { ChartStyle, DivisionalChartResponse, KundaliVargas } from '@myvedicstar/contracts';
import { useState } from 'react';

import { useTranslation } from '../../../shared/i18n/I18nProvider';
import { AssessmentHost } from '../assessment/AssessmentHost';
import { ChartStyleSwitch } from '../charts/ChartStyleSwitch';
import { ChartView } from '../charts/ChartView';
import { useVargas } from './useVargas';
import styles from './Vargas.module.css';

/** The birth chart counted from the Moon's sign: the same placements, a different first house. */
export function chandraChart(rasi: DivisionalChartResponse): DivisionalChartResponse | null {
  const moon = rasi.houses
    .flatMap((house) => house.placements)
    .find((placement) => placement.planet === 'Moon');
  return moon ? { ...rasi, ascendantSign: moon.sign } : null;
}

function LagnaChandraBody({ section }: { section: KundaliVargas }) {
  const { t } = useTranslation();
  const [style, setStyle] = useState<ChartStyle>('north-indian');
  const rasi = section.vargas.find((varga) => varga.divisional === 'D1');
  const chandra = rasi ? chandraChart(rasi) : null;

  return (
    <section className={styles.section} aria-labelledby="kundali-lagna-chandra-heading">
      <h2 className={styles.title} id="kundali-lagna-chandra-heading">
        {t('kundali.lagnaChandra.title')}
      </h2>
      <p className={styles.intro}>{t('kundali.lagnaChandra.intro')}</p>
      <ChartStyleSwitch style={style} onChange={setStyle} name="lagna-chandra-style" />
      <div className={styles.pair}>
        <ChartView response={rasi} style={style} compact title={t('kundali.lagnaChandra.lagnaTitle')} />
        {chandra ? (
          <ChartView
            response={chandra}
            style={style}
            compact
            title={t('kundali.lagnaChandra.chandraTitle')}
            reference={{
              marker: t('kundali.lagnaChandra.chandraMarker'),
              caption: t('kundali.lagnaChandra.chandraCaption', { sign: chandra.ascendantSign ?? '' }),
            }}
          />
        ) : (
          <p className={styles.note}>{t('kundali.lagnaChandra.noMoon')}</p>
        )}
      </div>
    </section>
  );
}

/** Lagna and Chandra charts side by side, from the same vargas response the Divisional page reads (one cache entry). */
export function LagnaChandraCharts({ profileId }: { profileId: string }) {
  const { t } = useTranslation();
  const vargas = useVargas(profileId);
  return (
    <AssessmentHost
      title={t('kundali.lagnaChandra.title')}
      status={vargas.status}
      data={vargas.section}
      errorKind={vargas.errorKind}
      reload={vargas.reload}
    >
      {(data) => <LagnaChandraBody section={data} />}
    </AssessmentHost>
  );
}
