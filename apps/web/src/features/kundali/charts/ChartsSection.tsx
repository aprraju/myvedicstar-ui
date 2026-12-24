import {
  divisionalChartValues,
  isChartDrawable,
  isChartProvisional,
  type KundaliCapabilities,
} from '@myvedicstar/contracts';
import { useState } from 'react';

import { useTranslation } from '../../../shared/i18n/I18nProvider';
import { AssessmentHost } from '../assessment/AssessmentHost';
import { CardHead } from '../tone/CardHead';
import { useVargas } from '../vargas/useVargas';
import styles from './Charts.module.css';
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
  const [style] = useChartStyle();
  const chart = useChart(profileId, divisionsOf(label));
  // Each division is listed with its Lagna sign, read from the same Shodashvarga response the Divisional page uses.
  // A provisional or undrawn division has no definite Lagna, so it is listed by name alone.
  const vargas = useVargas(profileId);
  const lagnaSigns: Record<string, string | undefined> = Object.fromEntries(
    (vargas.section?.vargas ?? [])
      .filter((varga) => isChartDrawable(varga) && !isChartProvisional(varga))
      .map((varga) => [varga.divisional, varga.ascendantSign]),
  );

  // The names the Divisional charts page uses ("D9 Navamsa"), from the same response.
  const names: Record<string, string> = Object.fromEntries(
    (vargas.section?.vargas ?? []).map((varga) => [
      varga.divisional,
      varga.method === varga.divisional
        ? varga.divisional
        : t('kundali.vargas.chartTitle', { varga: varga.divisional, name: varga.method }),
    ]),
  );
  const title = names[label] ?? label;

  return (
    <section className={styles.section} aria-labelledby="kundali-charts-heading">
      <CardHead id="kundali-charts-heading" title={t('kundali.charts.title')} />
      <DivisionPicker
        capabilities={capabilities}
        labels={divisionalChartValues}
        names={names}
        lagnaSigns={lagnaSigns}
        selected={label}
        onSelect={setLabel}
      />
      <AssessmentHost
        title={title}
        status={chart.status}
        data={chart.section}
        errorKind={chart.errorKind}
        reload={chart.reload}
      >
        {(data) => <ChartView response={data} style={style} title={title} />}
      </AssessmentHost>
    </section>
  );
}
