import { type LocalDate, todayIn } from '@myvedicstar/date-time';
import { type BirthTimeValue, birthTimeWindowError, changeBirthTimeMode } from '@myvedicstar/domain-models';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText, ChoiceChips, TextField } from '../../shared/components';
import { useTranslation } from '../../shared/i18n';
import { useTheme } from '../../shared/theme';
import {
  dateFromParts,
  type DateParts,
  dateToParts,
  timeFromParts,
  type TimeParts,
  timeToParts,
} from './birth-parts';

/**
 * Date of birth as day, month and year numbers: typing a birth year is quicker than scrolling a picker back decades.
 * Reports the date only when it is a real one that is not in the future; otherwise an empty value, so Save stays off.
 */
export function BirthDateField({
  value,
  timeZone,
  onChange,
  label,
  latest,
}: {
  value: LocalDate;
  /** Another use of the field: its own label, and a latest date other than today. */
  label?: string;
  latest?: LocalDate;
  /** The birth place's zone, whose today is the latest valid date. */
  timeZone: string;
  onChange: (value: LocalDate) => void;
}) {
  const { t } = useTranslation();
  const [parts, setParts] = useState<DateParts>(() => dateToParts(value));
  const last = latest ?? todayIn(timeZone);
  const change = (patch: Partial<DateParts>) => {
    const next = { ...parts, ...patch };
    setParts(next);
    onChange(dateFromParts(next, last) ?? '');
  };
  const complete = parts.day !== '' && parts.month !== '' && parts.year.length === 4;
  return (
    <View style={styles.field}>
      <AppText variant="label">{label ?? t('vedicProfiles.form.birthDate')}</AppText>
      <View style={styles.row}>
        {(['day', 'month', 'year'] as const).map((part) => (
          <View key={part} style={styles.part}>
            <TextField
              label={t(`vedicProfiles.form.${part}`)}
              value={parts[part]}
              keyboardType="number-pad"
              maxLength={part === 'year' ? 4 : 2}
              onChangeText={(text) => change({ [part]: digits(text) })}
            />
          </View>
        ))}
      </View>
      {complete && !dateFromParts(parts, last) && <FieldError text={t('vedicProfiles.form.dateInvalid')} />}
    </View>
  );
}

/** Known, approximate (from–to) or unknown time of birth, with the same rules as web. */
export function BirthTimeField({
  value,
  onChange,
}: {
  value: BirthTimeValue;
  onChange: (value: BirthTimeValue) => void;
}) {
  const { t } = useTranslation();
  const problem = birthTimeWindowError(value);
  return (
    <View style={styles.field}>
      <AppText variant="label">{t('vedicProfiles.form.birthTime')}</AppText>
      <ChoiceChips
        label={t('vedicProfiles.form.birthTime')}
        value={value.mode}
        options={(['known', 'approximate', 'unknown'] as const).map((mode) => ({
          value: mode,
          label: t(`vedicProfiles.form.birthTimeMode.${mode}`),
        }))}
        onChange={(mode) => onChange(changeBirthTimeMode(value, mode))}
      />
      {value.mode === 'known' && (
        <TimeInput
          key="known"
          label={t('vedicProfiles.form.birthTimeExact')}
          value={value.from}
          onChange={(from) => onChange({ ...value, from })}
        />
      )}
      {value.mode === 'approximate' && (
        <>
          <TimeInput
            key="from"
            label={t('kundali.birthTime.fromLabel')}
            value={value.from}
            onChange={(from) => onChange({ ...value, from })}
          />
          <TimeInput
            key="to"
            label={t('kundali.birthTime.toLabel')}
            value={value.to}
            onChange={(to) => onChange({ ...value, to })}
          />
        </>
      )}
      {value.mode === 'unknown' ? (
        <AppText variant="secondary">{t('vedicProfiles.form.birthTimeUnknownHint')}</AppText>
      ) : (
        <AppText variant="secondary">{t('vedicProfiles.form.secondHint')}</AppText>
      )}
      {(problem === 'crosses-midnight' || problem === 'not-ascending') && (
        <FieldError
          text={t(
            problem === 'crosses-midnight'
              ? 'kundali.birthTime.error.crossesMidnight'
              : 'kundali.birthTime.error.notAscending',
          )}
        />
      )}
    </View>
  );
}

export function TimeInput({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  const { t } = useTranslation();
  const [parts, setParts] = useState<TimeParts>(() => timeToParts(value));
  const change = (patch: Partial<TimeParts>) => {
    const next = { ...parts, ...patch };
    setParts(next);
    onChange(timeFromParts(next) ?? '');
  };
  return (
    <View style={styles.field}>
      <AppText variant="label">{label}</AppText>
      <View style={styles.row}>
        {(['hour', 'minute', 'second'] as const).map((part) => (
          <View key={part} style={styles.part}>
            <TextField
              label={t(`vedicProfiles.form.${part}`)}
              accessibilityLabel={`${label}: ${t(`vedicProfiles.form.${part}`)}`}
              value={parts[part]}
              keyboardType="number-pad"
              maxLength={2}
              onChangeText={(text) => change({ [part]: digits(text) })}
            />
          </View>
        ))}
      </View>
      <ChoiceChips
        label={label}
        value={parts.half}
        options={(['am', 'pm'] as const).map((half) => ({
          value: half,
          label: t(`vedicProfiles.form.${half}`),
        }))}
        onChange={(half) => change({ half })}
      />
      {parts.hour !== '' && parts.minute !== '' && !timeFromParts(parts) && (
        <FieldError text={t('vedicProfiles.form.timeInvalid')} />
      )}
    </View>
  );
}

function FieldError({ text }: { text: string }) {
  const theme = useTheme();
  return (
    <AppText accessibilityRole="alert" accessibilityLiveRegion="polite" style={{ color: theme.colors.error }}>
      {text}
    </AppText>
  );
}

const digits = (text: string) => text.replace(/\D/g, '');

const styles = StyleSheet.create({
  field: { gap: 8 },
  row: { flexDirection: 'row', gap: 8 },
  part: { flex: 1, minWidth: 0 },
});
