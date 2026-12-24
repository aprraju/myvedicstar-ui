import type { DivisionalChartResponse, KundaliPlanets } from '@myvedicstar/contracts';
import { chalitChart } from '@myvedicstar/kundali-model/chalit-chart';
import { chandraChart } from '@myvedicstar/kundali-model/derived-charts';
import { useId, useMemo, useState } from 'react';

import { useTranslation } from '../../../shared/i18n/I18nProvider';
import { AssessmentHost } from '../assessment/AssessmentHost';
import { useBhavas } from '../bhavas/useBhavas';
import { type ChartMarkers, ChartView } from '../charts/ChartView';
import { useChart } from '../charts/useChart';
import { useChartStyle } from '../charts/useChartStyle';
import { usePlanets } from '../planets/usePlanets';
import styles from './KundaliMobile.module.css';

const CHART_KINDS = ['d1', 'd9', 'moon', 'chalit'] as const;
type ChartKind = (typeof CHART_KINDS)[number];

/** One chart drawn full width; its houses open their details under it on a tap (ChartView does this on phones). */
function TappableChart({
  response,
  title,
  markers,
  showDegrees,
  reference,
}: {
  response: DivisionalChartResponse;
  title: string;
  markers: ChartMarkers | undefined;
  showDegrees: boolean;
  reference?: { marker: string; caption: string } | undefined;
}) {
  const [style] = useChartStyle();
  return (
    <ChartView
      response={response}
      style={style}
      title={title}
      markers={markers}
      showDegrees={showDegrees}
      {...(reference ? { reference } : {})}
      collapseTable
    />
  );
}

function DivisionalChart({
  profileId,
  kind,
  markers,
}: {
  profileId: string;
  kind: 'd1' | 'd9' | 'moon';
  markers: ChartMarkers | undefined;
}) {
  const { t } = useTranslation();
  const chart = useChart(profileId, kind === 'd9' ? 9 : 1);
  const title = t(`kundali.mobile.chart.${kind}Title`);
  return (
    <AssessmentHost
      title={title}
      status={chart.status}
      data={chart.section}
      errorKind={chart.errorKind}
      reload={chart.reload}
    >
      {(data) => {
        if (kind !== 'moon') {
          return (
            <TappableChart response={data} title={title} markers={markers} showDegrees={kind === 'd1'} />
          );
        }
        const chandra = chandraChart(data);
        return chandra ? (
          <TappableChart
            response={chandra}
            title={title}
            markers={markers}
            showDegrees
            reference={{
              marker: t('kundali.lagnaChandra.chandraMarker'),
              caption: t('kundali.lagnaChandra.chandraCaption', { sign: chandra.ascendantSign ?? '' }),
            }}
          />
        ) : (
          <p className={styles.muted}>{t('kundali.lagnaChandra.noMoon')}</p>
        );
      }}
    </AssessmentHost>
  );
}

function ChalitChart({ profileId, markers }: { profileId: string; markers: ChartMarkers | undefined }) {
  const { t } = useTranslation();
  const bhavas = useBhavas(profileId);
  const title = t('kundali.mobile.chart.chalitTitle');
  return (
    <AssessmentHost
      title={title}
      status={bhavas.status}
      data={bhavas.section}
      errorKind={bhavas.errorKind}
      reload={bhavas.reload}
    >
      {(data) => {
        const chart = chalitChart(data);
        return chart ? (
          <TappableChart response={chart} title={title} markers={markers} showDegrees={false} />
        ) : (
          <p className={styles.muted}>{t('kundali.charts.notDrawn')}</p>
        );
      }}
    </AssessmentHost>
  );
}

const markersOf = (planets: KundaliPlanets | null): ChartMarkers | undefined =>
  planets
    ? Object.fromEntries(
        planets.planets.map((row) => [row.planet, { retrograde: row.retrograde, combust: row.combust }]),
      )
    : undefined;

/**
 * The Chart tab on a phone: one chart at a time, full width, in the chart style saved in Settings. A segmented control
 * switches between the Lagna chart (D1), Navamsa (D9), the Moon chart and Bhava Chalit; each chart is requested only
 * when it is first shown.
 */
export function MobileChartPanel({ profileId }: { profileId: string }) {
  const { t } = useTranslation();
  const groupName = useId();
  const [kind, setKind] = useState<ChartKind>('d1');
  const planets = usePlanets(profileId);
  const markers = useMemo(() => markersOf(planets.section), [planets.section]);

  return (
    <section className={styles.chartPanel} aria-labelledby={`${groupName}-title`}>
      <h2 className="visually-hidden" id={`${groupName}-title`}>
        {t('kundali.mobile.chart.title')}
      </h2>
      <fieldset className={styles.segmented}>
        <legend className="visually-hidden">{t('kundali.mobile.chart.choose')}</legend>
        {CHART_KINDS.map((value) => (
          <label key={value} className={styles.segment} data-checked={kind === value || undefined}>
            <input
              type="radio"
              name={groupName}
              value={value}
              checked={kind === value}
              onChange={() => setKind(value)}
              className={styles.segmentInput}
            />
            <span>{t(`kundali.mobile.chart.${value}`)}</span>
          </label>
        ))}
      </fieldset>
      {kind === 'chalit' ? (
        <ChalitChart profileId={profileId} markers={markers} />
      ) : (
        <DivisionalChart key={kind} profileId={profileId} kind={kind} markers={markers} />
      )}
    </section>
  );
}
