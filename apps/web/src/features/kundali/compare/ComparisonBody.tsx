import { useTranslation } from '../../../shared/i18n/I18nProvider';
import styles from './Compare.module.css';
import { ComparisonTable } from './ComparisonTable';
import { useComparison } from './useComparison';

/**
 * KUN-15: the comparison body for a chosen pair of owned Astro Profiles.
 *
 * One component per STATUS, not one component with four conditionals: the statuses are mutually exclusive states of the
 * same surface, and a reader should be able to see that from the shape of the code. Two of them are the ones the issue
 * names:
 *  - **indeterminate** still renders the table (the scored categories are real and useful) but the total is withheld by
 *    `comparisonTotal`, and no row prints a number where nothing was scored;
 *  - **not-found** is the API's 404 for a profile the caller does not own, worded identically for a missing one so the
 *    surface does not re-open the enumeration oracle the API closed.
 *
 * The capability boundary is consumed in the hook: when it does not publish Ashtakoota, this renders 'not supported'
 * rather than requesting the feature - the issue's rule that this surface consumes the boundary instead of hardcoding
 * support.
 */
export function ComparisonBody({ profileA, profileB }: { profileA: string; profileB: string }) {
  const { t } = useTranslation();
  const { status, view, reload } = useComparison(profileA, profileB);

  switch (status) {
    case 'loading':
      return (
        <p className={styles.hint} role="status" data-testid="compare-loading">
          {t('kundali.compare.compareLoading')}
        </p>
      );
    case 'not-supported':
      // The capability-gap state, deliberately shaped like VarshaphalSection's: the section keeps its region and heading,
      // and the gap is a statement inside it rather than the section not existing. `data-compare-state` mirrors
      // `data-varshaphal-state` so a test and a reader can both name which gap this is.
      return (
        <section
          className={styles.section}
          aria-labelledby="kundali-compare-gap-title"
          data-testid="compare-not-supported"
        >
          <h2 className={styles.title} id="kundali-compare-gap-title">
            {t('kundali.compare.sectionTitle')}
          </h2>
          <p className={styles.unavailable} role="status" data-compare-state="capability-gap">
            {t('kundali.compare.notSupported')}
          </p>
        </section>
      );
    case 'not-found':
      return (
        <p className={styles.unavailable} role="status" data-testid="compare-not-found">
          {t('kundali.compare.notFound')}
        </p>
      );
    case 'error':
      return (
        <div data-testid="compare-error">
          <p className={styles.unavailable} role="alert">
            {t('kundali.compare.loadFailed')}
          </p>
          <button type="button" className={styles.control} onClick={reload}>
            {t('kundali.compare.retry')}
          </button>
        </div>
      );
    case 'ready':
    case 'indeterminate':
      // The view is guaranteed non-null for both; the guard is for the compiler, not for the user.
      return view === null ? null : (
        <div data-testid={status === 'indeterminate' ? 'compare-indeterminate' : 'compare-ready'}>
          {status === 'indeterminate' && (
            <p className={styles.hint} data-testid="compare-certainty">
              {t('kundali.compare.partial')}
            </p>
          )}
          <ComparisonTable
            comparison={view}
            labelA={t('kundali.compare.sideA')}
            labelB={t('kundali.compare.sideB')}
          />
        </div>
      );
  }
}
