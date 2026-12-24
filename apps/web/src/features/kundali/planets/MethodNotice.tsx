import type { UnsupportedReason } from '@myvedicstar/contracts';
import { reasonKey } from '@myvedicstar/kundali-model/reason-text';

import { useTranslation } from '../../../shared/i18n/I18nProvider';
import styles from './Planets.module.css';

/**
 * The reason a fact is missing, as localized text.
 *
 * The server sends codes; this maps them through the catalog. An unknown code renders as a generic sentence instead of
 * the raw identifier, so a new server reason cannot leak an internal token into the interface.
 */
export function ReasonText({ reason }: { reason: UnsupportedReason }) {
  const { t } = useTranslation();
  // One exhaustive map for every section: a reason added to the contract fails compilation until it has text.
  const key = reasonKey(reason);
  return (
    <span className={styles.reason} data-reason={reason}>
      {' — '}
      {t(key)}
    </span>
  );
}
