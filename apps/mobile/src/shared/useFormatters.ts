import { formatLocalDate, formatTime, type LocalDate } from '@myvedicstar/date-time';
import { useMemo } from 'react';

import { useTranslation } from './i18n';

/** Dates, times and measured numbers in the UI language, always in the zone the caller names. */
export function useFormatters() {
  const { locale } = useTranslation();
  return useMemo(() => {
    const day = (instant: string, timeZone: string, year: boolean) =>
      new Intl.DateTimeFormat(locale, {
        ...(year ? { year: 'numeric' as const } : {}),
        month: 'short',
        day: 'numeric',
        timeZone,
      }).format(new Date(instant));
    return {
      date: (instant: string, timeZone: string) => day(instant, timeZone, true),
      localDate: (date: LocalDate) => formatLocalDate(date, locale),
      /** `Oct 5, 3:37 PM` */
      dateTime: (instant: string, timeZone: string) =>
        `${day(instant, timeZone, false)}, ${formatTime(instant, { timeZone, locale })}`,
      /** `Oct 5, 2041, 3:37 PM` */
      dateTimeWithYear: (instant: string, timeZone: string) =>
        `${day(instant, timeZone, true)}, ${formatTime(instant, { timeZone, locale })}`,
      /** `6:12:45 AM` */
      clock: (instant: string, timeZone: string) =>
        new Intl.DateTimeFormat(locale, {
          hour: 'numeric',
          minute: '2-digit',
          second: '2-digit',
          timeZone,
        }).format(new Date(instant)),
      /** Rounded without Intl.NumberFormat, which Hermes may not have. */
      decimal: (value: number, digits = 3) => String(Number(value.toFixed(digits))),
    };
  }, [locale]);
}
