import Ionicons from '@expo/vector-icons/Ionicons';
import { formatLocalDate, type LocalDate } from '@myvedicstar/date-time';
import type { CalendarMonth, FestivalsByDate, StatusTone } from '@myvedicstar/domain-models';
import { useMemo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '../../shared/components';
import { useTranslation } from '../../shared/i18n';
import { STATUS_ICON, statusToneColors } from '../../shared/statusTone';
import { useTheme, weight } from '../../shared/theme';

const TONES: readonly StatusTone[] = ['highly-favorable', 'favorable', 'mixed', 'caution', 'avoid'];

/** The Panchang month: each day shows its Tithi at sunrise, the day's rating and any festival or observance. */
export function MonthGrid({
  calendar,
  monthTitle,
  selected,
  festivals,
  onSelect,
}: {
  calendar: CalendarMonth;
  monthTitle: string;
  selected: LocalDate | undefined;
  festivals: FestivalsByDate;
  onSelect: (date: LocalDate) => void;
}) {
  const { t, locale } = useTranslation();
  const theme = useTheme();
  // 4 January 2026 is a Sunday: localized weekday names, Sunday first.
  const weekdays = useMemo(
    () =>
      Array.from({ length: 7 }, (_, i) =>
        new Intl.DateTimeFormat(locale, { weekday: 'short', timeZone: 'UTC' }).format(
          Date.UTC(2026, 0, 4 + i),
        ),
      ),
    [locale],
  );
  return (
    <View style={styles.gap}>
      <View accessibilityLabel={t('calendar.monthGrid', { month: monthTitle })} style={styles.grid}>
        {weekdays.map((name) => (
          <View key={name} style={styles.cell} importantForAccessibility="no-hide-descendants">
            <AppText variant="label" maxFontSizeMultiplier={1.2} numberOfLines={1} style={styles.center}>
              {name}
            </AppText>
          </View>
        ))}
        {calendar.weeks.flat().map((day, index) => {
          if (!day) return <View key={`pad-${index}`} style={styles.cell} />;
          // Within the festival window the backend's festivals are authoritative; outside it (past months, more than
          // 90 days ahead) the Tithi-based observance is shown instead.
          const known = festivals.covers(day.date);
          const events = known
            ? festivals.festivalsOn(day.date).map((festival) => festival.name)
            : day.observance
              ? [t(`calendar.observances.${day.observance}`)]
              : [];
          const colors = day.tone ? statusToneColors(theme, day.tone) : undefined;
          const isSelected = day.date === selected;
          return (
            <View key={day.date} style={styles.cell}>
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ selected: isSelected }}
                accessibilityLabel={[
                  formatLocalDate(day.date, locale),
                  day.tithi?.name,
                  day.ratingName,
                  ...events,
                  day.isToday ? t('calendar.todayMarker') : undefined,
                ]
                  .filter(Boolean)
                  .join(', ')}
                onPress={() => onSelect(day.date)}
                style={({ pressed }) => [
                  styles.day,
                  {
                    backgroundColor: colors?.bg ?? theme.colors.surface,
                    borderColor: isSelected || day.isToday ? theme.colors.primary : theme.colors.border,
                    borderWidth: isSelected ? 3 : day.isToday ? 2 : 1,
                    opacity: pressed ? 0.8 : 1,
                  },
                ]}
              >
                <AppText
                  maxFontSizeMultiplier={1.2}
                  style={{
                    fontWeight: weight(day.isToday ? theme.fontWeight.bold : theme.fontWeight.semibold),
                  }}
                >
                  {day.dayOfMonth}
                </AppText>
                <View style={styles.marks}>
                  {day.tone && colors && (
                    <Ionicons name={STATUS_ICON[day.tone]} size={12} color={colors.fg} />
                  )}
                  {events.length > 0 && <Ionicons name="star" size={12} color={theme.colors.auspicious} />}
                </View>
                {day.tithi && (
                  <AppText maxFontSizeMultiplier={1.1} numberOfLines={1} style={styles.tithi}>
                    {day.tithi.shortName || day.tithi.name.replace(/^(?:Krishna|Shukla)\s+/i, '')}
                  </AppText>
                )}
              </Pressable>
            </View>
          );
        })}
      </View>
      <View style={styles.legend} accessibilityLabel={t('calendar.legendRating')}>
        {TONES.map((tone) => (
          <Legend
            key={tone}
            icon={STATUS_ICON[tone]}
            color={statusToneColors(theme, tone).fg}
            label={t(`summary.tone.${tone}`)}
          />
        ))}
        <Legend icon="star" color={theme.colors.auspicious} label={t('festivals.onThisDay')} />
      </View>
    </View>
  );
}

function Legend({
  icon,
  color,
  label,
}: {
  icon: (typeof STATUS_ICON)[StatusTone];
  color: string;
  label: string;
}) {
  return (
    <View style={styles.legendItem}>
      <Ionicons name={icon} size={14} color={color} />
      <AppText variant="label">{label}</AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  gap: { gap: 12 },
  // Seven equal columns that always fit the screen width (phones and foldables never scroll sideways).
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  cell: { width: `${100 / 7}%`, padding: 1.5 },
  center: { textAlign: 'center' },
  day: { minHeight: 62, alignItems: 'center', justifyContent: 'center', borderRadius: 8, overflow: 'hidden' },
  marks: { flexDirection: 'row', gap: 2, minHeight: 12 },
  tithi: { fontSize: 10, lineHeight: 14 },
  legend: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 4 },
});
