import type { KundaliDashaTimeline } from '@myvedicstar/contracts';
import { Link, useLocation } from 'react-router';

import { useTranslation } from '../../../../shared/i18n/I18nProvider';
import styles from './Dashboard.module.css';
import { dashaSpan } from './format';

/** A server instant as a calendar date in the timeline's display zone. */
function useDate() {
  const { locale } = useTranslation();
  return (instant: string, timeZone: string) =>
    new Intl.DateTimeFormat(locale, { year: 'numeric', month: 'short', day: 'numeric', timeZone }).format(
      new Date(instant),
    );
}

/**
 * Vimshottari summary: the balance of the first mahadasha at birth, then every mahadasha with its start date. The one
 * the server resolved as running opens to its antardasha (and deeper levels when sent); the full sub-period tables live
 * on the Dashas page. Nothing here decides which period is current: that is `periodPath`, from the server.
 */
export function VimshottariCard({ timeline }: { timeline: KundaliDashaTimeline }) {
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
      <h2 className={styles.cardTitle} id="kundali-vimshottari-heading">
        {t('kundali.dashboard.vimshottari.title')}
      </h2>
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
            {timeline.mahadashas.map((period) => {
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
                    label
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
