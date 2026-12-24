import type { KundaliDashaTimeline } from '@myvedicstar/contracts';
import { chalitChart } from '@myvedicstar/kundali-model/chalit-chart';
import { lordName } from '@myvedicstar/kundali-model/lords';
import { dashaSpan } from '@myvedicstar/kundali-model/overview-format';
import { useMemo, useState } from 'react';
import { ActivityIndicator } from 'react-native';

import { AppText, Button, ChoiceChips } from '../../../shared/components';
import { useTranslation } from '../../../shared/i18n';
import { useFormatters } from '../../../shared/useFormatters';
import { type ChartMarkers, ChartView } from '../ChartView';
import { Badge, ExpandRow, Facts, Lines, QueryBody, QuerySection, SectionCard } from '../kit';
import { useBasicDetails, useBhavas, useChart, useDashaPeriods, useDashas, usePlanets } from '../queries';
import { ChandraChart } from './ChartsViews';
import { PlanetsSection } from './PlanetsView';

/** Kundali at a glance: the facts everything else is read from, shown above every tab. */
export function Glance({ profileId }: { profileId: string }) {
  const translator = useTranslation();
  const { t } = translator;
  const planets = usePlanets(profileId);
  const dashas = useDashas(profileId, 'vimshottari');
  const basic = useBasicDetails(profileId);
  const lagna = planets.data?.ascendant;
  const moon = planets.data?.planets.find((row) => row.planet === 'moon');
  const [maha, antar] = dashas.data?.periodPath ?? [];
  const birth = basic.data?.birth;
  const none = t('kundali.dashboard.notAvailable');
  const withLord = (value: string | undefined, lord: string | undefined) =>
    value && lord ? `${value} (${t('kundali.dashboard.glance.lord', { lord })})` : value;
  const show = (query: { isPending: boolean }, value: string | null | undefined) =>
    value ?? (query.isPending ? '…' : none);
  const failed = [planets, dashas, basic].filter((query) => query.isError);
  return (
    <SectionCard tone="keyFacts" title={t('kundali.dashboard.glance.title')}>
      <Facts
        rows={[
          [
            t('kundali.dashboard.glance.lagna'),
            show(planets, withLord(lagna?.sign, lordName(translator, lagna?.signLord))),
          ],
          [
            t('kundali.dashboard.glance.rashi'),
            show(planets, withLord(moon?.sign, lordName(translator, moon?.signLord))),
          ],
          [
            t('kundali.dashboard.glance.nakshatra'),
            show(
              planets,
              withLord(
                moon?.nakshatra === undefined || moon.pada === undefined
                  ? moon?.nakshatra
                  : t('kundali.dashboard.glance.nakshatraPada', {
                      nakshatra: moon.nakshatra,
                      pada: moon.pada,
                    }),
                lordName(translator, moon?.nakshatraLord),
              ),
            ),
          ],
          [
            t('kundali.dashboard.glance.dasha'),
            show(
              dashas,
              maha && antar
                ? t('kundali.dashboard.glance.dashaPair', { maha: maha.lord, antar: antar.lord })
                : maha?.lord,
            ),
          ],
          [
            `${t('kundali.details.basic.date')} · ${t('kundali.details.basic.time')}`,
            show(basic, birth && [birth.date, birth.time].filter(Boolean).join(' · ')),
          ],
          [t('kundali.details.basic.weekday'), show(basic, birth?.civilWeekday)],
          [t('kundali.details.basic.place'), show(basic, birth?.place)],
        ]}
      />
      {failed.length > 0 && (
        <Button
          variant="secondary"
          label={t('kundali.retry')}
          onPress={() => failed.forEach((query) => void query.refetch())}
        />
      )}
    </SectionCard>
  );
}

export function OverviewView({ profileId, onOpenDashas }: { profileId: string; onOpenDashas: () => void }) {
  const { t } = useTranslation();
  const dashas = useDashas(profileId, 'vimshottari');
  return (
    <>
      <ChartPanel profileId={profileId} />
      <QuerySection tone="dasha" title={t('kundali.dashboard.vimshottari.title')} query={dashas}>
        {(timeline) => <Vimshottari profileId={profileId} timeline={timeline} onOpenDashas={onOpenDashas} />}
      </QuerySection>
      <PlanetsSection profileId={profileId} />
    </>
  );
}

const KINDS = ['d1', 'd9', 'moon', 'chalit'] as const;

function ChartPanel({ profileId }: { profileId: string }) {
  const { t } = useTranslation();
  const [kind, setKind] = useState<(typeof KINDS)[number]>('d1');
  const planets = usePlanets(profileId);
  const markers = useMemo<ChartMarkers | undefined>(
    () =>
      planets.data &&
      Object.fromEntries(
        planets.data.planets.map((row) => [row.planet, { retrograde: row.retrograde, combust: row.combust }]),
      ),
    [planets.data],
  );
  const title = t(`kundali.mobile.chart.${kind}`);
  return (
    <SectionCard tone="charts" title={t('kundali.dashboard.charts.title')}>
      <ChoiceChips
        label={t('kundali.dashboard.charts.title')}
        value={kind}
        options={KINDS.map((value) => ({ value, label: t(`kundali.mobile.chart.${value}`) }))}
        onChange={setKind}
      />
      {kind === 'chalit' ? (
        <Chalit profileId={profileId} title={title} markers={markers} />
      ) : (
        <SignChart key={kind} profileId={profileId} kind={kind} title={title} markers={markers} />
      )}
    </SectionCard>
  );
}

function SignChart({
  profileId,
  kind,
  title,
  markers,
}: {
  profileId: string;
  kind: 'd1' | 'd9' | 'moon';
  title: string;
  markers: ChartMarkers | undefined;
}) {
  const query = useChart(profileId, kind === 'd9' ? 9 : 1);
  return (
    <QueryBody title={title} query={query}>
      {(chart) =>
        kind === 'moon' ? (
          <ChandraChart rasi={chart} title={title} markers={markers} showDegrees />
        ) : (
          <ChartView response={chart} title={title} markers={markers} showDegrees={kind === 'd1'} />
        )
      }
    </QueryBody>
  );
}

function Chalit({
  profileId,
  title,
  markers,
}: {
  profileId: string;
  title: string;
  markers: ChartMarkers | undefined;
}) {
  const query = useBhavas(profileId);
  return (
    <QueryBody title={title} query={query}>
      {(section) => (
        <ChartView response={chalitChart(section) ?? undefined} title={title} markers={markers} />
      )}
    </QueryBody>
  );
}

function Vimshottari({
  profileId,
  timeline,
  onOpenDashas,
}: {
  profileId: string;
  timeline: KundaliDashaTimeline;
  onOpenDashas: () => void;
}) {
  const { t } = useTranslation();
  const format = useFormatters();
  const zone = timeline.displayTimezone;
  const [first] = timeline.mahadashas;
  const [running, ...within] = timeline.periodPath;
  const line = (period: { lord: string; startUtc: string; endUtc: string }) =>
    t('kundali.dashboard.vimshottari.sub', {
      lord: period.lord,
      start: format.date(period.startUtc, zone),
      end: format.date(period.endUtc, zone),
    });
  if (!first) return <AppText>{t('kundali.dashboard.vimshottari.none')}</AppText>;
  return (
    <>
      <AppText>
        {t('kundali.dashboard.vimshottari.balance', {
          lord: first.lord,
          ...dashaSpan(first.startUtc, first.endUtc),
        })}
      </AppText>
      {timeline.mahadashas.map((period, index) => {
        const isRunning = running?.startUtc === period.startUtc && running.lord === period.lord;
        return (
          <ExpandRow
            key={period.startUtc}
            title={period.lord}
            detail={format.date(period.startUtc, zone)}
            defaultOpen={isRunning}
            badge={
              isRunning ? <Badge tone="good">{t('kundali.dashboard.vimshottari.now')}</Badge> : undefined
            }
          >
            {isRunning && within.length > 0 ? (
              <Lines items={within.map(line)} />
            ) : (
              <Antardashas profileId={profileId} index={index} line={line} />
            )}
          </ExpandRow>
        );
      })}
      <Button variant="secondary" label={t('kundali.dashboard.vimshottari.more')} onPress={onOpenDashas} />
    </>
  );
}

function Antardashas({
  profileId,
  index,
  line,
}: {
  profileId: string;
  index: number;
  line: (period: { lord: string; startUtc: string; endUtc: string }) => string;
}) {
  const { t } = useTranslation();
  const query = useDashaPeriods(profileId, 'vimshottari', [index]);
  if (query.isError) {
    return (
      <>
        <AppText>{t('kundali.dashas.subPeriodsError')}</AppText>
        <Button variant="secondary" label={t('kundali.dashas.retry')} onPress={() => void query.refetch()} />
      </>
    );
  }
  if (!query.data) return <ActivityIndicator accessibilityLabel={t('kundali.dashas.loadingSubPeriods')} />;
  return <Lines items={query.data.periods.map(line)} />;
}
