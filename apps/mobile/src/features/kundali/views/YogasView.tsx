import type { YogaAssessment } from '@myvedicstar/contracts';
import { StyleSheet, View } from 'react-native';

import { AppText } from '../../../shared/components';
import { useTranslation } from '../../../shared/i18n';
import { useTheme, weight } from '../../../shared/theme';
import { useFormatters } from '../../../shared/useFormatters';
import { Badge, type BadgeTone, ExpandRow, QuerySection, SectionCard, SubHeading } from '../kit';
import { useYogas } from '../queries';

const STATUS_TONE: Record<YogaAssessment['status'], BadgeTone> = {
  satisfied: 'good',
  'not-satisfied': 'neutral',
  indeterminate: 'note',
};

export function YogasView({ profileId }: { profileId: string }) {
  const { t } = useTranslation();
  const query = useYogas(profileId);
  return (
    <>
      <QuerySection tone="yogas" title={t('kundali.yogas.title')} query={query} state={(section) => section}>
        {({ assessments }) => {
          const transit = assessments.filter((row) => row.scope === 'transit');
          return (
            <>
              {assessments.length === 0 && <AppText>{t('kundali.yogas.noneFound')}</AppText>}
              {assessments
                .filter((row) => row.scope === 'natal')
                .map((row) => (
                  <Assessment key={row.key} row={row} />
                ))}
              {transit.length > 0 && (
                <>
                  <SubHeading>{t('kundali.yogas.transitGroup')}</SubHeading>
                  <AppText variant="secondary">{t('kundali.yogas.transitNote')}</AppText>
                  {transit.map((row) => (
                    <Assessment key={row.key} row={row} />
                  ))}
                </>
              )}
            </>
          );
        }}
      </QuerySection>
      <SectionCard tone="remedies" title={t('kundali.remedies.title')}>
        <AppText>{t('kundali.remedies.comingSoon')}</AppText>
      </SectionCard>
    </>
  );
}

/** Name and status; opens only when there is an explanation to read. */
function Assessment({ row }: { row: YogaAssessment }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const format = useFormatters();
  const status = t(`kundali.yogas.status.${row.status}`);
  const badge = <Badge tone={STATUS_TONE[row.status]}>{status}</Badge>;
  const text =
    row.status === 'satisfied' ? row.interpretation : row.status === 'indeterminate' ? row.reason : undefined;
  if (!text) {
    return (
      <View
        accessible
        style={[styles.row, { borderColor: theme.colors.border, borderRadius: theme.radius.md }]}
      >
        <AppText style={{ fontWeight: weight(theme.fontWeight.semibold) }}>{row.name}</AppText>
        {badge}
      </View>
    );
  }
  return (
    <ExpandRow title={row.name} badge={badge} accessibilityLabel={`${row.name}, ${status}`}>
      <AppText>{text}</AppText>
      {row.scope === 'transit' && row.referenceInstant && (
        <AppText variant="secondary">
          {t('kundali.yogas.transitReference', { when: format.dateTime(row.referenceInstant, 'UTC') })}
        </AppText>
      )}
    </ExpandRow>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 12,
  },
});
