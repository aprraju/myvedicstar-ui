import { useId } from 'react';
import { Link, useSearchParams } from 'react-router';

import { useTranslation } from '../../shared/i18n/I18nProvider';
import { routes } from '../../shared/routing/paths';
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
 * The same chooser for the Kundali on a phone, at the top of the page: a labelled, full-width native select, always
 * shown (with one profile too, so the reader sees whose chart this is), with a link to add another profile when there
 * is only one.
 */
export function KundaliPhoneProfile() {
  const { t } = useTranslation();
  const id = useId();
  const choice = useProfileChoice();
  if (choice === null) return null;

  return (
    <div className={styles.phoneField} data-testid="kundali-phone-profile">
      <label htmlFor={id} className={styles.phoneLabel}>
        {t('kundali.profileLabel')}
      </label>
      <select
        id={id}
        className={styles.phoneSelect}
        value={choice.value}
        onChange={(event) => choice.choose(event.target.value)}
      >
        {choice.summaries.map((row) => (
          <option key={row.id} value={row.id}>
            {row.name}
          </option>
        ))}
      </select>
      {choice.summaries.length < 2 && (
        <Link to={routes.astroProfiles} className={styles.phoneAdd}>
          {t('vedicProfiles.add')}
        </Link>
      )}
    </div>
  );
}
