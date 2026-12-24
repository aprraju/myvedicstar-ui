import { useId } from 'react';

import { useTranslation } from '../../../shared/i18n/I18nProvider';
import { CardHead } from '../tone/CardHead';
import styles from './Remedies.module.css';

/** Remedies, until AI-based analysis is available: one line, and no request for the section's data. */
export function RemediesSection() {
  const { t } = useTranslation();
  const titleId = useId();
  return (
    <section className={styles.section} aria-labelledby={titleId} data-testid="remedies-section">
      <CardHead id={titleId} title={t('kundali.remedies.title')} />
      <p className={styles.comingSoon}>{t('kundali.remedies.comingSoon')}</p>
    </section>
  );
}
