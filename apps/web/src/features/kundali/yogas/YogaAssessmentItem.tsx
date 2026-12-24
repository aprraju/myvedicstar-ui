import type { YogaAssessment } from '@myvedicstar/contracts';

import { useTranslation } from '../../../shared/i18n/I18nProvider';
import { useFormatters } from '../../../shared/i18n/useFormatters';
import styles from './Yogas.module.css';

/**
 * One finding: its name and its verdict in words (the dot is decoration, never the only signal).
 *
 * A finding with something to read opens as a native <details>, so the keyboard, focus and open state are the browser's
 * own: the explanation of a finding that is present, or why one cannot be determined. A finding that is not present, or
 * has no explanation, is a plain row with nothing to open.
 */
export function YogaAssessmentItem({
  assessment,
  timeZoneId,
}: {
  assessment: YogaAssessment;
  timeZoneId: string;
}) {
  const { t } = useTranslation();
  const { dateTime } = useFormatters();

  const heading = (
    <>
      <span className={styles.itemName}>{assessment.name}</span>
      <span className={styles.status} data-status={assessment.status}>
        <span aria-hidden="true" className={styles.statusDot} />
        {t(`kundali.yogas.status.${assessment.status}`)}
      </span>
    </>
  );

  const text =
    assessment.status === 'satisfied'
      ? assessment.interpretation
      : assessment.status === 'indeterminate'
        ? assessment.reason
        : undefined;
  if (!text) {
    return (
      <div className={`${styles.item} ${styles.row}`} data-status={assessment.status}>
        {heading}
      </div>
    );
  }

  return (
    <details className={styles.item} data-status={assessment.status}>
      <summary className={`${styles.row} ${styles.summary}`}>
        {heading}
        <span aria-hidden="true" className={styles.chevron} />
      </summary>
      <div className={styles.explanation}>
        <p>{text}</p>
        {/* A transit finding is dated: it is a moving sky, never a permanent statement about the birth chart. */}
        {assessment.scope === 'transit' && assessment.referenceInstant && (
          <p className={styles.transitNote}>
            {t('kundali.yogas.transitReference', { when: dateTime(assessment.referenceInstant, timeZoneId) })}
          </p>
        )}
      </div>
    </details>
  );
}
