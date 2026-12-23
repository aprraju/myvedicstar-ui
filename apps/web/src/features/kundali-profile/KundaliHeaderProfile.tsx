import { useId } from 'react';
import { useSearchParams } from 'react-router';

import { useTranslation } from '../../shared/i18n/I18nProvider';
import styles from './KundaliHeaderProfile.module.css';
import { primaryProfile } from './primaryProfile';
import { PROFILE_PARAM } from './profileParam';
import { useKundaliProfile } from './useKundaliProfile';

/**
 * The owned profiles, the one being read and a way to choose another. Reads the same profile-list query as the page
 * (one request, one cache entry) and writes the choice to the URL, which the page already treats as the source of
 * truth. Before the page has defaulted the URL, the primary profile is shown as selected, so a chooser never flashes a
 * placeholder.
 */
function useProfileChoice() {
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

  return { summaries, value, choose };
}

/**
 * The header's context control on the Kundali page. A Kundali is calculated from the profile's own birth place, so the
 * app-wide location (and tradition) chooser has nothing to say here; this switches which Astro Profile is read.
 */
export function KundaliHeaderProfile() {
  const { t } = useTranslation();
  const id = useId();
  const choice = useProfileChoice();
  if (choice === null) return null;

  return (
    <div className={styles.field}>
      <label htmlFor={id} className={styles.label}>
        {t('kundali.profileLabel')}
      </label>
      <select
        id={id}
        className={styles.select}
        value={choice.value}
        onChange={(event) => choice.choose(event.target.value)}
      >
        {choice.summaries.map((row) => (
          <option key={row.id} value={row.id}>
            {row.name}
          </option>
        ))}
      </select>
    </div>
  );
}

/**
 * The same chooser as a small "Change" control, for the Kundali's compact phone header. The visible pill is the label;
 * the native select lies over it, so a tap opens the phone's own picker and assistive tech meets an ordinary select.
 */
export function KundaliProfileChange() {
  const { t } = useTranslation();
  const choice = useProfileChoice();
  if (choice === null || choice.summaries.length < 2) return null;

  return (
    <span className={styles.change}>
      <span aria-hidden="true">{t('kundali.mobile.change')}</span>
      <select
        className={styles.changeSelect}
        aria-label={t('kundali.selected.change')}
        value={choice.value}
        onChange={(event) => choice.choose(event.target.value)}
      >
        {choice.summaries.map((row) => (
          <option key={row.id} value={row.id}>
            {row.name}
          </option>
        ))}
      </select>
    </span>
  );
}
