import {
  dashaLevelsBySystem,
  type DashaSystem,
  type KundaliDashaPeriod,
  type KundaliDashaTimeline,
} from '@myvedicstar/contracts';
import { reasonKey } from '@myvedicstar/kundali-model/reason-text';
import type { Translator } from '@myvedicstar/localization';
import { ActivityIndicator, View } from 'react-native';

import { AppText, Button } from '../../../shared/components';
import { useTranslation } from '../../../shared/i18n';
import { useTheme, weight } from '../../../shared/theme';
import { useFormatters } from '../../../shared/useFormatters';
import { Badge, ExpandRow, QuerySection, SectionCard, SubHeading } from '../kit';
import { useDashaPeriods, useDashas, useDashaSystem } from '../queries';

const same = (a: KundaliDashaPeriod, b: KundaliDashaPeriod) =>
  a.level === b.level && a.lord === b.lord && a.startUtc === b.startUtc;
const isOnPath = (period: KundaliDashaPeriod, path: readonly KundaliDashaPeriod[]) =>
  path.some((entry) => same(entry, period));

export function levelName(translator: Translator, level: string) {
  return translator.tDynamic(`kundali.dashas.level.${level.toLowerCase()}`, undefined, level);
}

export function DashasView({ profileId }: { profileId: string }) {
  const { t } = useTranslation();
  const system = useDashaSystem();
  const query = useDashas(profileId, system);
  return (
    <>
      {query.data && system !== null && (
        <DashaNow profileId={profileId} system={system} timeline={query.data} />
      )}
      <QuerySection
        tone="dasha"
        title={
          system === null
            ? t('kundali.dashas.title')
            : t('kundali.dashas.titleFor', { system: t(`kundali.dashas.system.${system}`) })
        }
        query={query}
      >
        {(timeline) => <Timeline profileId={profileId} system={system} timeline={timeline} />}
      </QuerySection>
    </>
  );
}

function DashaNow({
  profileId,
  system,
  timeline,
}: {
  profileId: string;
  system: DashaSystem;
  timeline: KundaliDashaTimeline;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const format = useFormatters();
  const [maha, antar] = timeline.periodPath;
  const deepest = antar ?? maha;
  return (
    <SectionCard tone="dasha" title={t('kundali.mobile.dasha.now')}>
      {maha === undefined || deepest === undefined ? (
        <AppText>{t('kundali.mobile.dasha.none')}</AppText>
      ) : (
        <>
          <AppText style={{ fontSize: theme.fontSize.xl, fontWeight: weight(700) }}>
            {timeline.periodPath.map((period) => period.lord).join(' › ')}
          </AppText>
          <AppText>
            {t('kundali.mobile.dasha.until', {
              date: format.date(deepest.endUtc, timeline.displayTimezone),
            })}
          </AppText>
          {antar !== undefined && (
            <NextPeriod profileId={profileId} system={system} timeline={timeline} maha={maha} antar={antar} />
          )}
        </>
      )}
    </SectionCard>
  );
}

function NextPeriod({
  profileId,
  system,
  timeline,
  maha,
  antar,
}: {
  profileId: string;
  system: DashaSystem;
  timeline: KundaliDashaTimeline;
  maha: KundaliDashaPeriod;
  antar: KundaliDashaPeriod;
}) {
  const { t } = useTranslation();
  const format = useFormatters();
  const index = timeline.mahadashas.findIndex((period) => same(period, maha));
  const { data } = useDashaPeriods(profileId, system, [Math.max(index, 0)]);
  if (index < 0 || !data) return null;
  const at = data.periods.findIndex((period) => same(period, antar));
  const nextAntar = at >= 0 ? data.periods[at + 1] : undefined;
  const next = nextAntar ?? timeline.mahadashas[index + 1];
  if (!next) return null;
  return (
    <AppText variant="secondary">
      {t('kundali.mobile.dasha.next', {
        path: nextAntar ? `${maha.lord} › ${nextAntar.lord}` : next.lord,
        date: format.date(next.startUtc, timeline.displayTimezone),
      })}
    </AppText>
  );
}

function Timeline({
  profileId,
  system,
  timeline,
}: {
  profileId: string;
  system: DashaSystem | null;
  timeline: KundaliDashaTimeline;
}) {
  const translator = useTranslation();
  const { t } = translator;
  const reason = (path: string) => timeline.unsupported.find((entry) => entry.path === path)?.reason;
  const withheld = reason('Mahadashas');
  const pathReason = reason('PeriodPath');
  if (timeline.mahadashas.length === 0 && withheld !== undefined) {
    return (
      <>
        <SubHeading>{t('kundali.dashas.unavailableTitle')}</SubHeading>
        <AppText>{t(reasonKey(withheld))}</AppText>
      </>
    );
  }
  return (
    <>
      {timeline.moonLongitude !== undefined && (
        <AppText variant="secondary">
          {t('kundali.dashas.moonsLongitude', { degrees: timeline.moonLongitude.toFixed(2) })}
        </AppText>
      )}
      <SubHeading>{t('kundali.dashas.pathHeading')}</SubHeading>
      {timeline.periodPath.length === 0 ? (
        <>
          <AppText>{t('kundali.dashas.pathEmpty')}</AppText>
          {pathReason !== undefined && <AppText variant="secondary">{t(reasonKey(pathReason))}</AppText>}
        </>
      ) : (
        timeline.periodPath.map((period) => (
          <PeriodText
            key={`${period.level}-${period.startUtc}`}
            period={period}
            timeZone={timeline.displayTimezone}
          />
        ))
      )}
      <SubHeading>{t('kundali.dashas.mahadashasHeading')}</SubHeading>
      {timeline.mahadashas.length === 0 && <AppText>{t('kundali.dashas.emptyTimeline')}</AppText>}
      {timeline.mahadashas.map((period, index) => (
        <PeriodItem
          key={period.startUtc}
          period={period}
          timeZone={timeline.displayTimezone}
          periodPath={timeline.periodPath}
        >
          {system !== null && (
            <SubPeriods
              profileId={profileId}
              system={system}
              path={[index]}
              periodPath={timeline.periodPath}
              timeZone={timeline.displayTimezone}
            />
          )}
        </PeriodItem>
      ))}
    </>
  );
}

function usePeriodText(period: KundaliDashaPeriod, timeZone: string) {
  const translator = useTranslation();
  const format = useFormatters();
  return {
    title: `${period.lord} · ${levelName(translator, period.level)}`,
    range: translator.t('kundali.dashas.periodRange', {
      start: format.dateTimeWithYear(period.startUtc, timeZone),
      end: format.dateTimeWithYear(period.endUtc, timeZone),
    }),
  };
}

function PeriodText({ period, timeZone }: { period: KundaliDashaPeriod; timeZone: string }) {
  const { title, range } = usePeriodText(period, timeZone);
  return (
    <View accessible>
      <AppText style={{ fontWeight: weight(600) }}>{title}</AppText>
      <AppText variant="secondary">{range}</AppText>
    </View>
  );
}

function PeriodItem({
  period,
  timeZone,
  periodPath,
  children,
}: {
  period: KundaliDashaPeriod;
  timeZone: string;
  periodPath: readonly KundaliDashaPeriod[];
  children: React.ReactNode;
}) {
  const { t } = useTranslation();
  const { title, range } = usePeriodText(period, timeZone);
  const current = isOnPath(period, periodPath);
  const now = t('kundali.dashas.current');
  return (
    <ExpandRow
      title={title}
      detail={range}
      defaultOpen={current}
      badge={current ? <Badge tone="good">{now}</Badge> : undefined}
      accessibilityLabel={[title, current ? now : '', range].filter(Boolean).join(', ')}
    >
      {children}
    </ExpandRow>
  );
}

/** One level of sub-periods, read when its period is opened. */
export function SubPeriods({
  profileId,
  system,
  path,
  periodPath,
  timeZone,
}: {
  profileId: string;
  system: DashaSystem;
  path: readonly number[];
  periodPath: readonly KundaliDashaPeriod[];
  timeZone: string;
}) {
  const { t } = useTranslation();
  const query = useDashaPeriods(profileId, system, path);
  if (query.isError) {
    return (
      <View style={{ gap: 8 }}>
        <AppText>{t('kundali.dashas.subPeriodsError')}</AppText>
        <Button variant="secondary" label={t('kundali.dashas.retry')} onPress={() => void query.refetch()} />
      </View>
    );
  }
  if (!query.data) return <ActivityIndicator accessibilityLabel={t('kundali.dashas.loadingSubPeriods')} />;
  if (query.data.periods.length === 0) return <AppText>{t('kundali.dashas.noSubPeriods')}</AppText>;
  const opens = path.length + 2 <= dashaLevelsBySystem[system];
  return (
    <>
      {query.data.periods.map((period, index) =>
        opens ? (
          <PeriodItem key={period.startUtc} period={period} timeZone={timeZone} periodPath={periodPath}>
            <SubPeriods
              profileId={profileId}
              system={system}
              path={[...path, index]}
              periodPath={periodPath}
              timeZone={timeZone}
            />
          </PeriodItem>
        ) : (
          <View key={period.startUtc} style={{ gap: 2 }}>
            <PeriodText period={period} timeZone={timeZone} />
            {isOnPath(period, periodPath) && (
              <View style={{ flexDirection: 'row' }}>
                <Badge tone="good">{t('kundali.dashas.current')}</Badge>
              </View>
            )}
          </View>
        ),
      )}
    </>
  );
}
