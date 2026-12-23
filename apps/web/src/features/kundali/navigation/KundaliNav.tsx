import { Link, useLocation } from 'react-router';

import { useTranslation } from '../../../shared/i18n/I18nProvider';
import { ViewIcon } from '../tone/CardTone';
import styles from './KundaliNav.module.css';
import { DEFAULT_VIEW, type KundaliViewId, VIEW_PARAM } from './kundaliViews';

/**
 * The Kundali sub-navigation: a vertical menu beside the page on wide screens, a horizontally scrolling row of tabs
 * above it on narrow ones. Same links in both layouts, so there is one list in the accessibility tree; each link is a
 * real URL (profile and other choices kept), so a page can be opened in a new tab, bookmarked or shared.
 */
export function KundaliNav({ views, current }: { views: readonly KundaliViewId[]; current: KundaliViewId }) {
  const { t } = useTranslation();
  const location = useLocation();

  const hrefFor = (view: KundaliViewId) => {
    const params = new URLSearchParams(location.search);
    // The default view keeps the URL clean rather than encoding the default.
    if (view === DEFAULT_VIEW) params.delete(VIEW_PARAM);
    else params.set(VIEW_PARAM, view);
    const query = params.toString();
    return `${location.pathname}${query ? `?${query}` : ''}`;
  };

  return (
    <nav className={styles.nav} aria-label={t('kundali.nav.label')}>
      <ul className={styles.list}>
        {views.map((view) => (
          <li key={view} className={styles.item}>
            <Link
              to={hrefFor(view)}
              replace
              preventScrollReset
              className={styles.link}
              aria-current={view === current ? 'page' : undefined}
              data-view={view}
            >
              <ViewIcon view={view} />
              {t(`kundali.nav.view.${view}`)}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
