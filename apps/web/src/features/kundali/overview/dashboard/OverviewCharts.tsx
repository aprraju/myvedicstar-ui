import type { KundaliPlanets } from '@myvedicstar/contracts';
import { useMemo } from 'react';

import { useTranslation } from '../../../../shared/i18n/I18nProvider';
import { AssessmentHost } from '../../assessment/AssessmentHost';
import { ChartStyleSwitch } from '../../charts/ChartStyleSwitch';
import { type ChartMarkers, ChartView } from '../../charts/ChartView';
import { useChart } from '../../charts/useChart';
import { useChartStyle } from '../../charts/useChartStyle';
import styles from './Dashboard.module.css';

/**
 * The Lagna chart (D1) and the Navamsa (D9) side by side, in the remembered drawing style. Retrograde and combust
 * markers come from the planets section; degrees are printed on the Rashi chart only, where they are the placements'
 * own degrees.
 */
export function OverviewCharts({
  profileId,
  planets,
}: {
  profileId: string;
  planets: KundaliPlanets | null;
}) {
  const { t } = useTranslation();
  const [style, setStyle] = useChartStyle();
  const rashi = useChart(profileId, 1);
  const navamsa = useChart(profileId, 9);

  const markers = useMemo<ChartMarkers | undefined>(
    () =>
      planets
        ? Object.fromEntries(
            planets.planets.map((row) => [row.planet, { retrograde: row.retrograde, combust: row.combust }]),
          )
        : undefined,
    [planets],
  );

  const rashiTitle = t('kundali.dashboard.charts.rashi');
  const navamsaTitle = t('kundali.dashboard.charts.navamsa');

  return (
    <section className={styles.charts} aria-labelledby="kundali-overview-charts-heading">
      <div className={styles.chartsHeader}>
        <h2 className={styles.cardTitle} id="kundali-overview-charts-heading">
          {t('kundali.dashboard.charts.title')}
        </h2>
        <ChartStyleSwitch style={style} onChange={setStyle} />
      </div>
      <div className={styles.chartPair}>
        <AssessmentHost
          title={rashiTitle}
          status={rashi.status}
          data={rashi.section}
          errorKind={rashi.errorKind}
          reload={rashi.reload}
        >
          {(data) => (
            <ChartView
              response={data}
              style={style}
              title={rashiTitle}
              markers={markers}
              showDegrees
              collapseTable
            />
          )}
        </AssessmentHost>
        <AssessmentHost
          title={navamsaTitle}
          status={navamsa.status}
          data={navamsa.section}
          errorKind={navamsa.errorKind}
          reload={navamsa.reload}
        >
          {(data) => (
            <ChartView response={data} style={style} title={navamsaTitle} markers={markers} collapseTable />
          )}
        </AssessmentHost>
      </div>
    </section>
  );
}
