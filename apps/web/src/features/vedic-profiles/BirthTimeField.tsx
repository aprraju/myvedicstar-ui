import { type BirthTimeValue, birthTimeWindowError, changeBirthTimeMode } from '@myvedicstar/domain-models';

import { useTranslation } from '../../shared/i18n/I18nProvider';
import styles from './BirthTimeField.module.css';

export {
  type BirthTimeMode,
  type BirthTimeValue,
  birthTimeWindowError,
  changeBirthTimeMode,
} from '@myvedicstar/domain-models';

export const EMPTY_BIRTH_TIME: BirthTimeValue = { mode: 'known', from: '', to: '' };

/** The parts of a draft that decide whether Save may be pressed. Testable without rendering the page. */
export interface SavableDraft {
  name: string;
  occupation: string;
  relationship: string;
  customRelationship: string;
}

/** Occupation is mandatory: Save stays disabled while it is blank (owner decision, #28). */
export function isDraftSavable(draft: SavableDraft): boolean {
  const nameOk = draft.name.trim().length > 0;
  const occupationOk = draft.occupation.trim().length > 0;
  // "Other" is not a relationship on its own: it needs the free-text value.
  const relationshipOk = draft.relationship !== 'other' || draft.customRelationship.trim().length > 0;
  return nameOk && occupationOk && relationshipOk;
}

interface BirthTimeFieldProps {
  value: BirthTimeValue;
  onChange: (next: BirthTimeValue) => void;
  disabled?: boolean;
  /** Shown under the control; the Unknown option explains what is still calculated without a time. */
  hintId?: string;
}

/**
 * Birth Time as three explicit states. Presentational only: no persistence, no API calls — the save contract for this
 * field is still being agreed (see issue #28).
 */
export function BirthTimeField({ value, onChange, disabled = false, hintId }: BirthTimeFieldProps) {
  const { t } = useTranslation();
  const windowError = birthTimeWindowError(value);
  const errorMessage =
    windowError === 'crosses-midnight'
      ? t('kundali.birthTime.error.crossesMidnight')
      : windowError === 'not-ascending'
        ? t('kundali.birthTime.error.notAscending')
        : null;
  const errorId = 'birth-time-window-error';

  return (
    <fieldset className={styles.fieldset}>
      <legend className={styles.legend}>{t('vedicProfiles.form.birthTime')}</legend>
      <div className={styles.modes} role="radiogroup" aria-describedby={hintId}>
        {(['known', 'approximate', 'unknown'] as const).map((mode) => (
          <label key={mode} className={styles.modeOption}>
            <input
              type="radio"
              name="birth-time-mode"
              value={mode}
              checked={value.mode === mode}
              disabled={disabled}
              onChange={() => onChange(changeBirthTimeMode(value, mode))}
            />
            <span>{t(`vedicProfiles.form.birthTimeMode.${mode}`)}</span>
          </label>
        ))}
      </div>

      {value.mode === 'known' && (
        <div className={styles.timeRow}>
          <label className={styles.field}>
            <span className={styles.label}>{t('vedicProfiles.form.birthTimeExact')}</span>
            <input
              type="time"
              step="1"
              className={styles.input}
              value={value.from}
              disabled={disabled}
              onChange={(event) => onChange({ ...value, from: event.target.value })}
            />
          </label>
        </div>
      )}

      {value.mode === 'approximate' && (
        <div className={styles.timeRow}>
          <label className={styles.field}>
            <span className={styles.label}>{t('vedicProfiles.form.birthTimeFrom')}</span>
            <input
              type="time"
              step="1"
              className={styles.input}
              value={value.from}
              disabled={disabled}
              onChange={(event) => onChange({ ...value, from: event.target.value })}
            />
          </label>
          <label className={styles.field}>
            <span className={styles.label}>{t('vedicProfiles.form.birthTimeTo')}</span>
            <input
              type="time"
              step="1"
              className={styles.input}
              value={value.to}
              disabled={disabled}
              aria-invalid={errorMessage ? true : undefined}
              aria-describedby={errorMessage ? errorId : undefined}
              onChange={(event) => onChange({ ...value, to: event.target.value })}
            />
          </label>
        </div>
      )}

      {value.mode === 'unknown' && (
        <p className={styles.hint}>{t('vedicProfiles.form.birthTimeUnknownHint')}</p>
      )}

      {/* Announced on appearance without moving focus; the same message is the description of the end-time input. */}
      {errorMessage && (
        <p className={styles.error} role="alert" id={errorId}>
          {errorMessage}
        </p>
      )}
    </fieldset>
  );
}
