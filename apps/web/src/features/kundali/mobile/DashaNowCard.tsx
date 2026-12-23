import type { DashaSystem, KundaliDashaPeriod, KundaliDashaTimeline } from '@myvedicstar/contracts';

import { useTranslation } from '../../../shared/i18n/I18nProvider';
import { useDashaPeriods } from '../dashas/useDashaPeriods';
import { useDashas } from '../dashas/useDashas';
import { useDashaSystem } from '../dashas/useDashaSystem';
import styles from './KundaliMobile.module.css';

const samePeriod = (a: KundaliDashaPeriod, b: KundaliDashaPeriod) =>
  a.startUtc === b.startUtc && a.lord === b.lord;

function useDate(timeZone: string) {
  const { locale } = useTranslation();
  return (instant: string) =>
    new Intl.DateTimeFormat(locale, { year: 'numeric', month: 'short', day: 'numeric', timeZone }).format(
      new Date(instant),
    );
}

/**
 * What comes after the running second-level period: the next one in the same mahadasha (from the drill-down the
 * timeline already uses), or, after the last, the next mahadasha. Nothing is computed: both lists are the server's.
 */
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
  const date = useDate(timeline.displayTimezone);
  const mahaIndex = timeline.mahadashas.findIndex((period) => samePeriod(period, maha));
  const subs = useDashaPeriods(profileId, system, [Math.max(mahaIndex, 0)]);
  if (mahaIndex < 0 || subs.status !== 'ready' || !subs.data) return null;

  const at = subs.data.periods.findIndex((period) => samePeriod(period, antar));
  const nextAntar = at >= 0 ? subs.data.periods[at + 1] : undefined;
  const nextMaha = timeline.mahadashas[mahaIndex + 1];
  const path = nextAntar ? `${maha.lord} › ${nextAntar.lord}` : nextMaha?.lord;
  const start = nextAntar?.startUtc ?? nextMaha?.startUtc;
  if (path === undefined || start === undefined) return null;
  return <p className={styles.nowNext}>{t('kundali.mobile.dasha.next', { path, date: date(start) })}</p>;
}

/**
 * The Dasha tab's first card: the periods running now (maha › antar › pratyantar, as the server resolved them), when
 * the antardasha ends and what follows it. The full timeline sits below it.
 */
export function DashaNowCard({ profileId }: { profileId: string }) {
  const { t } = useTranslation();
  const system = useDashaSystem();
  const { status, timeline } = useDashas(profileId, { system, at: null });
  const date = useDate(timeline?.displayTimezone ?? 'UTC');
  if (status !== 'ready' || !timeline || system === null) return null;

  const [maha, antar] = timeline.periodPath;
  const deepest = antar ?? maha;
  return (
    <section className={styles.nowCard} aria-labelledby="kundali-dasha-now-heading" data-testid="dasha-now">
      <h2 className={styles.nowTitle} id="kundali-dasha-now-heading">
        {t('kundali.mobile.dasha.now')}
      </h2>
      {maha === undefined || deepest === undefined ? (
        <p className={styles.muted}>{t('kundali.mobile.dasha.none')}</p>
      ) : (
        <>
          <p className={styles.nowPath}>{timeline.periodPath.map((period) => period.lord).join(' › ')}</p>
          <p className={styles.nowUntil}>{t('kundali.mobile.dasha.until', { date: date(deepest.endUtc) })}</p>
          {antar !== undefined && (
            <NextPeriod profileId={profileId} system={system} timeline={timeline} maha={maha} antar={antar} />
          )}
        </>
      )}
    </section>
  );
}
