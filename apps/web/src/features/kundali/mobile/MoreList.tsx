import { moreViews } from '@myvedicstar/kundali-model/mobile-tabs';
import type { KundaliViewId } from '@myvedicstar/kundali-model/views';
import { Link } from 'react-router';

import { Icon } from '../../../shared/components/Icon';
import { useTranslation } from '../../../shared/i18n/I18nProvider';
import { ViewIcon } from '../tone/CardTone';
import styles from './KundaliMobile.module.css';
import { useViewHref } from './useViewHref';

/** The More tab: the Kundali pages that have no tab of their own, as a list of links. */
export function MoreList({
  available,
  views = moreViews,
}: {
  available: readonly KundaliViewId[];
  views?: readonly KundaliViewId[];
}) {
  const { t } = useTranslation();
  const hrefFor = useViewHref();
  return (
    <nav aria-label={t('kundali.mobile.more.label')}>
      <ul className={styles.moreList}>
        {views
          .filter((view) => available.includes(view))
          .map((view) => (
            <li key={view}>
              <Link to={hrefFor(view)} replace className={styles.moreLink} data-view={view}>
                <ViewIcon view={view} />
                <span>{t(`kundali.nav.view.${view}`)}</span>
                <Icon name="chevronRight" size={18} />
              </Link>
            </li>
          ))}
      </ul>
    </nav>
  );
}

/** Back to the More list from one of its pages. */
export function MoreBack() {
  const { t } = useTranslation();
  const hrefFor = useViewHref();
  return (
    <Link to={hrefFor('more')} replace className={styles.backLink}>
      <span aria-hidden="true">‹ </span>
      {t('kundali.mobile.more.back')}
    </Link>
  );
}
