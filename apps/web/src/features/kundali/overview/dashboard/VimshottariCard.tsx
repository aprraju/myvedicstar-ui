import type { KundaliDashaTimeline } from '@myvedicstar/contracts';
import { dashaSpan } from '@myvedicstar/kundali-model/overview-format';
import { type ReactNode, useState } from 'react';
import { Link, useLocation } from 'react-router';

import { useTranslation } from '../../../../shared/i18n/I18nProvider';
import { useDashaPeriods } from '../../dashas/useDashaPeriods';
import { CardHead } from '../../tone/CardHead';
import styles from './Dashboard.module.css';

/** A server instant as a calendar date in the timeline's display zone. */
function useDate() {
  const { locale } = useTranslation();
  return (instant: string, timeZone: string) =>
    new Intl.DateTimeFormat(locale, { year: 'numeric', month: 'short', day: 'numeric', timeZone }).format(
      new Date(instant),
    );
}

/** The antardashas of one mahadasha, fetched from the drill-down endpoint only once it is opened. */
function Antardashas({
  profileId,
  index,
  date,
  zone,
}: {
  profileId: string;
  index: number;
  date: (instant: string, timeZone: string) => string;
  zone: string;
}) {
  const { t } = useTranslation();
  const { status, data, reload } = useDashaPeriods(profileId, 'vimshottari', [index]);
  if (status === 'loading') {
    return (
      <p className={styles.muted} role="status">
        {t('kundali.dashas.loadingSubPeriods')}
      </p>
    );
  }
  if (status === 'error' || !data) {
    return (
      <p className={styles.muted}>
        {t('kundali.dashas.subPeriodsError')}{' '}
        <button type="button" onClick={reload}>
          {t('kundali.dashas.retry')}
        </button>
      </p>
    );
  }
  return (
    <ul className={styles.subList} data-testid={`antardashas-${index}`}>
      {data.periods.map((sub) => (
        <li key={sub.startUtc}>
          {t('kundali.dashboard.vimshottari.sub', {
            lord: sub.lord,
            start: date(sub.startUtc, zone),
            end: date(sub.endUtc, zone),
          })}
        </li>
      ))}
    </ul>
  );
}

/** A mahadasha that is not running: closed, and its antardashas load when it is opened. */
function ClosedMahadasha({
  label,
  ...props
}: {
  label: ReactNode;
  profileId: string;
  index: number;
  date: (instant: string, timeZone: string) => string;
  zone: string;
}) {
  const [open, setOpen] = useState(false);
  return (
    <details className={styles.dashaDetails} onToggle={(event) => setOpen(event.currentTarget.open)}>
      <summary>{label}</summary>
      {open && <Antardashas {...props} />}
    </details>
  );
}

/**
 * Vimshottari summary: the balance of the first mahadasha at birth, then every mahadasha with its start date. The one
 * the server resolved as running opens to its antardasha (and deeper levels when sent); the full sub-period tables live
 * on the Dashas page. Any other mahadasha opens to its antardashas, fetched on demand. Nothing here decides which period is current: that is `periodPath`, from the server.
 */
export function VimshottariCard({
  timeline,
  profileId,
}: {
  timeline: KundaliDashaTimeline;
  profileId: string;
}) {
  const { t } = useTranslation();
  const date = useDate();
  const location = useLocation();
  const zone = timeline.displayTimezone;
  const [first] = timeline.mahadashas;
  const [running, ...within] = timeline.periodPath;
  const balance = first ? dashaSpan(first.startUtc, first.endUtc) : undefined;

  const dashasHref = (() => {
    const params = new URLSearchParams(location.search);
    params.set('view', 'dashas');
    return `${location.pathname}?${params.toString()}`;
  })();

  return (
    <section className={styles.card} aria-labelledby="kundali-vimshottari-heading">
      <CardHead id="kundali-vimshottari-heading" title={t('kundali.dashboard.vimshottari.title')} />
      {timeline.mahadashas.length === 0 ? (
        <p className={styles.muted}>{t('kundali.dashboard.vimshottari.none')}</p>
      ) : (
        <>
          {first && balance && (
            <p className={styles.balance} data-testid="dasha-balance">
              {t('kundali.dashboard.vimshottari.balance', { lord: first.lord, ...balance })}
            </p>
          )}
          <ol className={styles.dashaList}>
            {timeline.mahadashas.map((period, index) => {
              const isRunning = running?.startUtc === period.startUtc && running.lord === period.lord;
              const label = (
                <span className={styles.dashaRow}>
                  <span className={styles.dashaLord}>{period.lord}</span>
                  <span className={styles.dashaDate}>{date(period.startUtc, zone)}</span>
                  {isRunning && (
                    <span className={styles.badge}>{t('kundali.dashboard.vimshottari.now')}</span>
                  )}
                </span>
              );
              return (
                <li key={period.startUtc} data-running={isRunning || undefined}>
                  {isRunning && within.length > 0 ? (
                    <details className={styles.dashaDetails} open>
                      <summary>{label}</summary>
                      <ul className={styles.subList}>
                        {within.map((sub) => (
                          <li key={`${sub.level}-${sub.startUtc}`}>
                            {t('kundali.dashboard.vimshottari.sub', {
                              lord: sub.lord,
                              start: date(sub.startUtc, zone),
                              end: date(sub.endUtc, zone),
                            })}
                          </li>
                        ))}
                      </ul>
                    </details>
                  ) : (
                    <ClosedMahadasha
                      label={label}
                      profileId={profileId}
                      index={index}
                      date={date}
                      zone={zone}
                    />
                  )}
                </li>
              );
            })}
          </ol>
          <Link className={styles.more} to={dashasHref}>
            {t('kundali.dashboard.vimshottari.more')}
          </Link>
        </>
      )}
    </section>
  );
}
