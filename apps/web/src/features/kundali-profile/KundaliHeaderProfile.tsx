import { useId } from 'react';
import { useSearchParams } from 'react-router';

import { useTranslation } from '../../shared/i18n/I18nProvider';
import styles from './KundaliHeaderProfile.module.css';
import { primaryProfile } from './primaryProfile';
import { PROFILE_PARAM } from './profileParam';
import { useKundaliProfile } from './useKundaliProfile';

/**
 * The header's context control on the Kundali page. A Kundali is calculated from the profile's own birth place, so the
 * app-wide location (and tradition) chooser has nothing to say here; this switches which Astro Profile is read.
 *
 * It reads the same profile-list query as the page (one request, one cache entry) and writes the choice to the URL,
 * which the page already treats as the source of truth. Before the page has defaulted the URL, the primary profile
 * is shown as selected, so the control never flashes a placeholder.
 */
export function KundaliHeaderProfile() {
  const { t } = useTranslation();
  const id = useId();
  const [searchParams, setSearchParams] = useSearchParams();
  const { status, summaries } = useKundaliProfile();

  if (status !== 'ready' || summaries.length === 0) return null;

  const requested = searchParams.get(PROFILE_PARAM);
  const value = summaries.some((row) => row.id === requested)
    ? (requested as string)
    : (primaryProfile(summaries)?.id ?? '');

  const choose = (next: string) =>
    setSearchParams(
      (previous) => {
        const updated = new URLSearchParams(previous);
        updated.set(PROFILE_PARAM, next);
        return updated;
      },
      { replace: true },
    );

  return (
    <div className={styles.field}>
      <label htmlFor={id} className={styles.label}>
        {t('kundali.profileLabel')}
      </label>
      <select
        id={id}
        className={styles.select}
        value={value}
        onChange={(event) => choose(event.target.value)}
      >
        {summaries.map((row) => (
          <option key={row.id} value={row.id}>
            {row.name}
          </option>
        ))}
      </select>
    </div>
  );
}
