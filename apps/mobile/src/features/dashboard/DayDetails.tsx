import type { Glossary } from '@myvedicstar/contracts';
import { formatDayMonth } from '@myvedicstar/date-time';
import { dashboardFactorReason, type DayDashboard, toneForRating } from '@myvedicstar/domain-models';
import { type ReactNode, useState } from 'react';
import { View } from 'react-native';

import { AppText, Button } from '../../shared/components';
import { useTranslation } from '../../shared/i18n';
import { statusToneColors } from '../../shared/statusTone';
import { useTheme } from '../../shared/theme';
import { MobileTimeline } from './MobileTimeline';
import { PanchangCard } from './PanchangCard';
import { PeriodCard } from './PeriodCard';

/** A day's timeline, auspicious times, Panchang, times to avoid and rating factors: Today and the Panchang calendar. */
export function DayDetails({
  dashboard,
  timeZone,
  glossary,
}: {
  dashboard: DayDashboard;
  timeZone: string;
  glossary: Glossary | undefined;
}) {
  const { t, locale } = useTranslation();
  const theme = useTheme();
  return (
    <>
      <MobileTimeline dashboard={dashboard} timeZone={timeZone} glossary={glossary} />
      <PeriodCard
        title={t('dashboard.auspiciousTitle', { day: formatDayMonth(dashboard.summary.date, locale) })}
        items={dashboard.auspicious}
        glossary={glossary}
        timeZone={timeZone}
        date={dashboard.summary.date}
        previewCount={3}
      />
      <PanchangCard dashboard={dashboard} timeZone={timeZone} />
      <Disclosure title={t('dashboard.avoidTitle', { day: formatDayMonth(dashboard.summary.date, locale) })}>
        <PeriodCard
          title={t('dashboard.avoidTitle', { day: formatDayMonth(dashboard.summary.date, locale) })}
          items={dashboard.avoid}
          glossary={glossary}
          timeZone={timeZone}
          date={dashboard.summary.date}
        />
      </Disclosure>
      <Disclosure
        title={t('dashboard.factorsTitle', {
          day: formatDayMonth(dashboard.summary.date, locale),
          rating: dashboard.ratingName,
        })}
      >
        {dashboard.factors.map((factor) => {
          const colors = statusToneColors(theme, toneForRating(factor.rating));
          return (
            <View
              key={`${factor.limb}-${factor.key}`}
              style={{
                padding: theme.spacing.sm,
                backgroundColor: colors.bg,
                borderRadius: theme.radius.md,
                gap: theme.spacing.xs,
              }}
            >
              <AppText variant="label" style={{ color: colors.fg }}>
                {factor.limbName}: {factor.name} · {factor.ratingName}
              </AppText>
              <AppText>{dashboardFactorReason(factor)}</AppText>
            </View>
          );
        })}
      </Disclosure>
    </>
  );
}

function Disclosure({ title, children }: { title: string; children: ReactNode }) {
  const theme = useTheme();
  const [expanded, setExpanded] = useState(false);
  return (
    <View
      style={{
        backgroundColor: theme.colors.surface,
        borderWidth: 1,
        borderColor: theme.colors.border,
        borderRadius: theme.radius.md,
        padding: theme.spacing.sm,
        gap: theme.spacing.sm,
      }}
    >
      <Button
        variant="ghost"
        label={title}
        expanded={expanded}
        icon={expanded ? 'chevron-up' : 'chevron-down'}
        onPress={() => setExpanded(!expanded)}
      />
      {expanded && children}
    </View>
  );
}
