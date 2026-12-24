import type { Festival, Glossary } from '@myvedicstar/contracts';
import { addDays, deviceTimeZone, formatLocalDate, type LocalDate, todayIn } from '@myvedicstar/date-time';
import { supportsTwoPanes } from '@myvedicstar/design-tokens';
import {
  addMonths,
  buildDayDashboardForDay,
  buildDaySummaryForDay,
  type CalendarDay,
  type SelectedLocation,
  type YearMonth,
  yearMonthOf,
} from '@myvedicstar/domain-models';
import { useRouter } from 'expo-router';
import { useMemo, useRef, useState } from 'react';
import { ActivityIndicator, type ScrollView, StyleSheet, View } from 'react-native';

import { useAuth } from '../../shared/auth';
import { AppText, Button, Card, Notice, Screen } from '../../shared/components';
import { errorMessageKey } from '../../shared/errors';
import { useTranslation } from '../../shared/i18n';
import { useWindowClass } from '../../shared/theme';
import { SignInPrompt } from '../auth/SignInPrompt';
import { DayDetails } from '../dashboard/DayDetails';
import { useFestivalsByDate } from '../festivals/useFestivals';
import { useGoodTimes } from '../good-time/useGoodTimes';
import { useLocationState } from '../location/LocationProvider';
import { LocationRow } from '../location/LocationRow';
import { DaySummaryContent } from '../today/DaySummaryCard';
import { useNow, withEmbeddedGoodTime } from '../today/usePanchangToday';
import { TraditionPicker } from '../tradition/TraditionProvider';
import { MonthGrid } from './MonthGrid';
import { useCalendarMonth } from './useCalendarMonth';

/**
 * Panchang calendar, same data and rules as web: the month with each day's Tithi, rating and festivals, and the
 * selected day's full Panchang under it (beside it when the window is wide enough).
 */
export function CalendarScreen() {
  const { t } = useTranslation();
  const { isAuthenticated } = useAuth();
  return isAuthenticated ? <Calendar /> : <SignInPrompt title={t('nav.calendar')} />;
}

function Calendar() {
  const { t, locale } = useTranslation();
  const now = useNow();
  const wide = supportsTwoPanes(useWindowClass());
  const scroll = useRef<ScrollView>(null);
  // Where the selected day starts: its pane's offset within the panes, below the header controls.
  const top = useRef({ panes: 0, day: 0 });
  const [picked, setPicked] = useState<{ month: YearMonth; day?: LocalDate } | null>(null);
  const festivals = useFestivalsByDate();

  // Until something is picked the calendar follows the selected location's today.
  const { location } = useLocationState();
  const today = todayIn(location?.timeZone ?? deviceTimeZone(), now);
  const shown = picked?.month ?? yearMonthOf(today);
  const { query, calendar } = useCalendarMonth(shown, now);
  const selected =
    calendar.days.find((day) => day.date === picked?.day) ??
    calendar.days.find((day) => day.date === today) ??
    calendar.days[0];
  const monthTitle = new Intl.DateTimeFormat(locale, {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(Date.UTC(shown.year, shown.month - 1, 1));

  const goToDay = (date: LocalDate) => setPicked({ month: yearMonthOf(date), day: date });

  return (
    <Screen wide={wide} scrollRef={scroll}>
      <AppText variant="title">{t('nav.calendar')}</AppText>
      <LocationRow />
      {location && (
        <>
          <TraditionPicker />
          <View
            style={wide ? styles.panes : styles.stack}
            onLayout={(event) => {
              top.current.panes = event.nativeEvent.layout.y;
            }}
          >
            <View style={wide ? styles.pane : undefined}>
              <Card style={styles.monthCard}>
                <View style={styles.toolbar}>
                  <Button
                    variant="ghost"
                    icon="chevron-back"
                    label=""
                    accessibilityLabel={t('calendar.previousMonth')}
                    onPress={() => setPicked({ month: addMonths(shown, -1) })}
                  />
                  <AppText variant="heading" style={styles.monthTitle}>
                    {monthTitle}
                  </AppText>
                  <Button
                    variant="ghost"
                    icon="chevron-forward"
                    label=""
                    accessibilityLabel={t('calendar.nextMonth')}
                    onPress={() => setPicked({ month: addMonths(shown, 1) })}
                  />
                </View>
                {picked && (
                  <Button variant="secondary" label={t('calendar.today')} onPress={() => setPicked(null)} />
                )}
                {query.isError && !query.data ? (
                  <View style={styles.stack}>
                    <AppText variant="heading">{t('calendar.errorTitle')}</AppText>
                    <Notice tone="error">{t(errorMessageKey(query.error))}</Notice>
                    <Button
                      variant="secondary"
                      label={t('states.retry')}
                      loading={query.isFetching}
                      onPress={() => void query.refetch()}
                    />
                  </View>
                ) : query.isPending ? (
                  <ActivityIndicator accessibilityLabel={t('calendar.loadingMonth')} />
                ) : (
                  <MonthGrid
                    calendar={calendar}
                    monthTitle={monthTitle}
                    selected={selected?.date}
                    festivals={festivals}
                    onSelect={(date) => {
                      goToDay(date);
                      if (!wide)
                        scroll.current?.scrollTo({ y: top.current.panes + top.current.day, animated: true });
                    }}
                  />
                )}
              </Card>
            </View>
            {query.data && selected && (
              <View
                style={[styles.stack, wide && styles.pane]}
                onLayout={(event) => {
                  top.current.day = event.nativeEvent.layout.y;
                }}
              >
                <SelectedDay
                  day={selected}
                  isToday={selected.date === today}
                  location={location}
                  festivals={festivals.festivalsOn(selected.date)}
                  glossary={query.data.glossary}
                  now={now}
                  onDay={goToDay}
                />
              </View>
            )}
          </View>
        </>
      )}
    </Screen>
  );
}

/** The day's rating and windows, its festivals, then the same details Today shows. */
function SelectedDay({
  day,
  isToday,
  location,
  festivals,
  glossary,
  now,
  onDay,
}: {
  day: CalendarDay;
  isToday: boolean;
  location: SelectedLocation;
  festivals: readonly Festival[];
  glossary: Glossary;
  now: number;
  onDay: (date: LocalDate) => void;
}) {
  const { t, locale } = useTranslation();
  const router = useRouter();
  const { timeZone } = location;
  // Only today has a live Good Time evaluation; other days show the one the backend embeds in the month.
  const { query: goodTimes } = useGoodTimes(isToday ? GENERAL : null);
  const panchang = day.panchang;
  const dashboard = useMemo(
    () => (panchang ? buildDayDashboardForDay(panchang, timeZone, now) : undefined),
    [panchang, timeZone, now],
  );
  const evaluation = isToday ? goodTimes.data : undefined;
  const summary = useMemo(() => {
    if (!panchang) return undefined;
    const result = buildDaySummaryForDay(panchang, timeZone, now, evaluation);
    return isToday ? result : withEmbeddedGoodTime(result, panchang, now);
  }, [panchang, timeZone, now, evaluation, isToday]);

  return (
    <>
      <View style={styles.toolbar}>
        <Button
          variant="ghost"
          icon="chevron-back"
          label=""
          accessibilityLabel={t('calendar.previousDay')}
          onPress={() => onDay(addDays(day.date, -1))}
        />
        <AppText variant="heading" style={styles.monthTitle} accessibilityLiveRegion="polite">
          {formatLocalDate(day.date, locale)}
        </AppText>
        <Button
          variant="ghost"
          icon="chevron-forward"
          label=""
          accessibilityLabel={t('calendar.nextDay')}
          onPress={() => onDay(addDays(day.date, 1))}
        />
      </View>
      {summary && dashboard ? (
        <>
          <DaySummaryContent
            mobile
            summary={summary}
            locationLabel={location.label}
            glossary={glossary}
            goodTimeLoading={isToday && goodTimes.isPending}
            onFindGoodTime={() => router.push('/good-time')}
          />
          {festivals.length > 0 && (
            <Card>
              <AppText variant="heading">{t('festivals.onThisDay')}</AppText>
              {festivals.map((festival) => (
                <AppText key={festival.key}>
                  {[festival.icon, festival.name].filter(Boolean).join(' ')}
                </AppText>
              ))}
            </Card>
          )}
          <DayDetails dashboard={dashboard} timeZone={timeZone} glossary={glossary} />
        </>
      ) : (
        <Notice>{t('calendar.noData')}</Notice>
      )}
    </>
  );
}

const GENERAL = { activity: 'general' };

const styles = StyleSheet.create({
  stack: { gap: 16 },
  panes: { flexDirection: 'row', alignItems: 'flex-start', gap: 16 },
  pane: { flex: 1, minWidth: 0 },
  // Narrow side padding, so the seven columns keep their width on small phones.
  monthCard: { paddingHorizontal: 6 },
  toolbar: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  monthTitle: { flex: 1, textAlign: 'center' },
});
