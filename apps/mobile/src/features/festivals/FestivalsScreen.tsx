import type { Festival } from '@myvedicstar/contracts';
import { formatLocalDate, formatTime, localDateOf } from '@myvedicstar/date-time';
import { groupFestivalsByMonth } from '@myvedicstar/domain-models';
import { useMemo, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { useAuth } from '../../shared/auth';
import { AppText, Button, Card, ChoiceChips, Notice, Screen } from '../../shared/components';
import { errorMessageKey } from '../../shared/errors';
import { useTranslation } from '../../shared/i18n';
import { useTheme } from '../../shared/theme';
import { SignInPrompt } from '../auth/SignInPrompt';
import { LocationRow } from '../location/LocationRow';
import { useUpcomingFestivals } from './useFestivals';

const RANGES = ['30', '60', '90'] as const;
const FILTERS = ['all', 'festival', 'observance'] as const;

/**
 * Upcoming festivals and observances, same as the web's phone layout: filter and range, the next event highlighted, then
 * one card per event under its month. Dates and timings are shown exactly as the backend returns them.
 */
export function FestivalsScreen() {
  const { t } = useTranslation();
  const { isAuthenticated } = useAuth();
  return isAuthenticated ? <Festivals /> : <SignInPrompt title={t('festivals.title')} />;
}

function Festivals() {
  const { t, locale } = useTranslation();
  const [show, setShow] = useState<(typeof FILTERS)[number]>('all');
  const [days, setDays] = useState<(typeof RANGES)[number]>('30');
  const { query, location } = useUpcomingFestivals(Number(days));
  const festivals = useMemo(
    () => (query.data?.festivals ?? []).filter((f) => show === 'all' || f.category === show),
    [query.data, show],
  );
  const months = useMemo(() => groupFestivalsByMonth(festivals, locale), [festivals, locale]);
  const next = festivals[0];

  return (
    <Screen>
      <View style={styles.tight}>
        <AppText variant="title">{t('festivals.title')}</AppText>
        {location && query.data && (
          <AppText variant="secondary">
            {t('festivals.mobile.where', {
              location: location.label,
              tradition: query.data.tradition.name,
            })}
          </AppText>
        )}
      </View>
      <LocationRow />
      {location && (
        <>
          <ChoiceChips
            label={t('festivals.filter')}
            value={show}
            onChange={setShow}
            options={FILTERS.map((value) => ({ value, label: t(`festivals.filters.${value}`) }))}
          />
          <View style={styles.tight}>
            <AppText variant="label">{t('festivals.range')}</AppText>
            <ChoiceChips
              label={t('festivals.range')}
              value={days}
              onChange={setDays}
              options={RANGES.map((value) => ({
                value,
                label: t('festivals.rangeOption', { days: value }),
              }))}
            />
          </View>
          {query.isPending ? (
            <ActivityIndicator accessibilityLabel={t('states.loading')} />
          ) : query.isError && !query.data ? (
            <Card>
              <AppText variant="heading">{t('festivals.errorTitle')}</AppText>
              <Notice tone="error">{t(errorMessageKey(query.error))}</Notice>
              <Button
                variant="secondary"
                label={t('states.retry')}
                loading={query.isFetching}
                onPress={() => void query.refetch()}
              />
            </Card>
          ) : !next ? (
            <Notice>{t('festivals.none')}</Notice>
          ) : (
            <>
              <AppText variant="secondary" accessibilityLiveRegion="polite">
                {t('festivals.countLabel', { count: festivals.length })}
              </AppText>
              <FestivalCard
                key={`next-${next.key}-${next.date}`}
                festival={next}
                timeZone={location.timeZone}
                highlight={t('festivals.mobile.comingUp')}
              />
              {months.map(({ key, title, items }) => (
                <View key={key} style={styles.month}>
                  <AppText variant="heading">{title}</AppText>
                  {items.map((festival) => (
                    <FestivalCard
                      key={`${festival.key}-${festival.date}`}
                      festival={festival}
                      timeZone={location.timeZone}
                    />
                  ))}
                </View>
              ))}
            </>
          )}
        </>
      )}
    </Screen>
  );
}

function FestivalCard({
  festival,
  timeZone,
  highlight,
}: {
  festival: Festival;
  timeZone: string;
  /** Heading of the highlighted "coming up next" card. */
  highlight?: string;
}) {
  const { t, locale } = useTranslation();
  const theme = useTheme();
  const [open, setOpen] = useState(false);
  const tone = festival.category === 'festival' ? 'auspicious' : 'info';
  const part = (options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat(locale, { ...options, timeZone: 'UTC' }).format(
      Date.parse(`${festival.date}T00:00:00Z`),
    );
  const when =
    festival.daysFromToday === 0
      ? t('festivals.today')
      : festival.daysFromToday === 1
        ? t('festivals.tomorrow')
        : t('festivals.inDays', { count: festival.daysFromToday });
  return (
    <Card style={highlight ? { borderColor: theme.colors.primary, borderWidth: 2 } : undefined}>
      {highlight && <AppText variant="heading">{highlight}</AppText>}
      <View style={styles.row}>
        <View
          accessible
          accessibilityLabel={formatLocalDate(festival.date, locale)}
          style={[
            styles.date,
            { backgroundColor: theme.colors.surfaceSubtle, borderRadius: theme.radius.md },
          ]}
        >
          <AppText variant="label">{part({ month: 'short' })}</AppText>
          <AppText variant="heading" accessibilityRole="none">
            {part({ day: 'numeric' })}
          </AppText>
          <AppText variant="label">{part({ weekday: 'short' })}</AppText>
        </View>
        <View style={styles.text}>
          <AppText variant="heading">{[festival.icon, festival.name].filter(Boolean).join(' ')}</AppText>
          <View style={styles.meta}>
            <AppText
              variant="label"
              style={{
                color: theme.colors[tone],
                backgroundColor: theme.colors[`${tone}Surface`],
                borderRadius: theme.radius.sm,
                paddingHorizontal: theme.spacing.xs,
              }}
            >
              {festival.categoryName}
            </AppText>
            <AppText variant="secondary">{when}</AppText>
          </View>
          {festival.description && (
            <AppText numberOfLines={open ? undefined : 2}>{festival.description}</AppText>
          )}
        </View>
      </View>
      {open && <Timing festival={festival} timeZone={timeZone} />}
      <Button
        variant="ghost"
        icon={open ? 'chevron-up' : 'chevron-down'}
        label={t(open ? 'festivals.mobile.hideDetails' : 'festivals.mobile.viewDetails')}
        accessibilityLabel={`${t(open ? 'festivals.mobile.hideDetails' : 'festivals.mobile.viewDetails')}: ${festival.name}`}
        expanded={open}
        onPress={() => setOpen(!open)}
      />
    </Card>
  );
}

/** The observance moment by its own name and the Tithi, Nakshatra or Sankranti it is based on. */
function Timing({ festival: { timing }, timeZone }: { festival: Festival; timeZone: string }) {
  const { t, locale } = useTranslation();
  const at = (instant: string) =>
    `${formatLocalDate(localDateOf(instant, timeZone), locale, 'medium')}, ${formatTime(instant, { timeZone, locale })}`;
  return (
    <View style={styles.tight}>
      {/* Days offset from the anchor day (Holi, Bhogi, Kanuma) have no observance window of their own. */}
      {timing.observanceStart !== null && timing.observanceEnd !== null && (
        <>
          <AppText variant="label">
            {t('festivals.mobile.observedAt', { moment: timing.observanceTimeName })}
          </AppText>
          <AppText>
            {timing.observanceStart === timing.observanceEnd
              ? at(timing.observanceStart)
              : `${at(timing.observanceStart)} – ${at(timing.observanceEnd)}`}
          </AppText>
        </>
      )}
      <AppText variant="label">{t('festivals.mobile.basis', { basis: timing.basis })}</AppText>
      <AppText>
        {timing.start === timing.end
          ? t('festivals.sankranti', { time: at(timing.start) })
          : t('festivals.basisWindow', {
              basis: timing.basis,
              start: at(timing.start),
              end: at(timing.end),
            })}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  tight: { gap: 6 },
  month: { gap: 12 },
  row: { flexDirection: 'row', gap: 12 },
  date: { alignItems: 'center', alignSelf: 'flex-start', minWidth: 60, padding: 8 },
  text: { flex: 1, minWidth: 0, gap: 4 },
  meta: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 },
});
