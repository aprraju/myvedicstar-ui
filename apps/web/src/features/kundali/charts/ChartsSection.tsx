import { divisionalChartValues, type KundaliCapabilities } from '@myvedicstar/contracts';
import { useState } from 'react';

import { useTranslation } from '../../../shared/i18n/I18nProvider';
import { AssessmentHost } from '../assessment/AssessmentHost';
import styles from './Charts.module.css';
import { ChartStyleSwitch } from './ChartStyleSwitch';
import { ChartView } from './ChartView';
import { DivisionPicker } from './DivisionPicker';
import { useChart } from './useChart';
import { useChartStyle } from './useChartStyle';

/** The Rashi chart is the one every reader starts from, so it is the default rather than "nothing selected". */
const DEFAULT_LABEL = 'D1';

const divisionsOf = (label: string): number => Number(/^D(\d+)$/.exec(label)?.[1] ?? 1);

/**
 * KUN-07 divisional charts. The picker lists every chart the contract names, ranked and labelled by the published
 * capability boundary; the chart itself is read from the API one division at a time and drawn only when its precision
 * is `computed` (ChartView owns that rule).
 */
export function ChartsSection({
  profileId,
  capabilities,
}: {
  profileId: string;
  capabilities: KundaliCapabilities;
}) {
  const { t } = useTranslation();
  const [label, setLabel] = useState<string>(DEFAULT_LABEL);
  const [style, setStyle] = useChartStyle();
  const chart = useChart(profileId, divisionsOf(label));

  return (
    <section className={styles.section} aria-labelledby="kundali-charts-heading">
      <h2 className={styles.sectionTitle} id="kundali-charts-heading">
        {t('kundali.charts.title')}
      </h2>
      <DivisionPicker
        capabilities={capabilities}
        labels={divisionalChartValues}
        selected={label}
        onSelect={setLabel}
      />
      <ChartStyleSwitch style={style} onChange={setStyle} />
      <AssessmentHost
        title={label}
        status={chart.status}
        data={chart.section}
        errorKind={chart.errorKind}
        reload={chart.reload}
      >
        {(data) => <ChartView response={data} style={style} title={label} />}
      </AssessmentHost>
    </section>
  );
}
