import { addDays, todayIn } from '@myvedicstar/date-time';
import { useEffect, useState } from 'react';

import { useNow } from '../../shared/hooks/useNow';
import { useTranslation } from '../../shared/i18n/I18nProvider';
import { useFormatters } from '../../shared/i18n/useFormatters';
import { loadHomeDays } from './panchang-data';
import { rahuKalamRows, US_CITIES } from './rahu-kalam-week';
import styles from './RahuKalamWeek.module.css';

/** Rahu Kalam for the next seven days in the four time zones of the mainland United States. */
export function RahuKalamWeek() {
  const { t } = useTranslation();
  const format = useFormatters();
  const first = todayIn('America/New_York', useNow());
  const [rows, setRows] = useState<ReturnType<typeof rahuKalamRows>>([]);
  useEffect(() => {
    let current = true;
    const dates = Array.from({ length: 7 }, (_, index) => addDays(first, index));
    Promise.all(US_CITIES.map((city) => loadHomeDays(city.id, dates))).then(
      (byCity) => current && setRows(rahuKalamRows(byCity, dates)),
      // The page explains Rahu Kalam without the table too.
      () => current && setRows([]),
    );
    return () => {
      current = false;
    };
  }, [first]);

  if (rows.length === 0) return null;
  return (
    <div className={styles.scroll} role="region" aria-label={t('pages.learn.rahuWeek')} tabIndex={0}>
      <table className={styles.table}>
        <caption>{t('pages.learn.rahuWeek')}</caption>
        <thead>
          <tr>
            <th scope="col">{t('pages.learn.date')}</th>
            {US_CITIES.map((city) => (
              <th key={city.id} scope="col">
                {`${t(city.zone)} (${city.name})`}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map(({ date, periods }) => (
            <tr key={date}>
              <th scope="row">{format.date(date)}</th>
              {US_CITIES.map(({ id, timeZone }, index) => {
                const period = periods[index];
                return <td key={id}>{period && format.range(period.start, period.end, timeZone, date)}</td>;
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
