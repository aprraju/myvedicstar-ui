import type { FieldView } from '@myvedicstar/kundali-model/certainty';
import { reasonKey } from '@myvedicstar/kundali-model/reason-text';

import { useTranslation } from '../../../shared/i18n/I18nProvider';
import styles from './Overview.module.css';

/**
 * Renders any overview field through the same three states, so an unavailable block looks identical wherever it
 * appears and never falls back to a dash, a zero or a guess. The reason is localized from a code; server prose is
 * never rendered.
 *
 * The field's name is NOT repeated here: every caller renders the value inside a `<dd>` whose `<dt>` already names it,
 * so a hidden copy of the label made the row read (and copy) as "Not available … Ascendant (Lagna)" after the term.
 */
export function FieldValue({ view }: { view: FieldView }) {
  const { t } = useTranslation();

  if (view.kind === 'unavailable') {
    return (
      <span className={styles.unavailable} data-state="unavailable">
        <span className={styles.unavailableText}>{t('kundali.overview.unavailable')}</span>
        <span className={styles.unavailableReason}>
          {' — '}
          {t(reasonKey(view.reason))}
        </span>
      </span>
    );
  }

  if (view.kind === 'range') {
    return (
      <span className={styles.range} data-state="range">
        <span className="visually-hidden">{t('kundali.overview.approximateLabel')} </span>
        {t('kundali.overview.range', { from: view.from, to: view.to })}
      </span>
    );
  }

  return <span data-state="value">{view.value}</span>;
}
