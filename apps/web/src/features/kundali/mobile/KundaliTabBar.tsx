import { type MobileTabId, mobileTabIds, VIEW_OF_TAB } from '@myvedicstar/kundali-model/mobile-tabs';
import type { KundaliViewId } from '@myvedicstar/kundali-model/views';
import { type KeyboardEvent, useRef } from 'react';
import { Link, useNavigate } from 'react-router';

import { Icon } from '../../../shared/components/Icon';
import { useTranslation } from '../../../shared/i18n/I18nProvider';
import { ViewIcon } from '../tone/CardTone';
import styles from './KundaliMobile.module.css';
import { useViewHref } from './useViewHref';

export const tabId = (tab: MobileTabId) => `kundali-tab-${tab}`;
export const PANEL_ID = 'kundali-tabpanel';

/**
 * The Kundali's tabs on a phone: a strip in the page under the key facts that sticks below the header while the page
 * scrolls (the site's bottom bar stays as on every page). Each tab is a real link (the page lives in the URL), with tab
 * semantics: one tab stop, arrow keys move between tabs, and the page below is their tab panel.
 */
export function KundaliTabBar({
  active,
  chartLabel,
}: {
  active: MobileTabId;
  /** The first tab's name where it opens the overview page rather than the phone's chart (tablets). */
  chartLabel?: string;
}) {
  const { t } = useTranslation();
  const hrefFor = useViewHref();
  const navigate = useNavigate();
  const refs = useRef<Partial<Record<MobileTabId, HTMLAnchorElement | null>>>({});

  const onKeyDown = (event: KeyboardEvent<HTMLAnchorElement>, index: number) => {
    const last = mobileTabIds.length - 1;
    const target =
      event.key === 'ArrowRight'
        ? index === last
          ? 0
          : index + 1
        : event.key === 'ArrowLeft'
          ? index === 0
            ? last
            : index - 1
          : event.key === 'Home'
            ? 0
            : event.key === 'End'
              ? last
              : event.key === ' '
                ? index
                : null;
    if (target === null) return;
    event.preventDefault();
    const tab = mobileTabIds[target] as MobileTabId;
    if (event.key === ' ') {
      void navigate(hrefFor(VIEW_OF_TAB[tab]), { replace: true, preventScrollReset: false });
      return;
    }
    refs.current[tab]?.focus();
  };

  return (
    <div className={styles.tabBar} data-kundali-tabbar="">
      <div role="tablist" aria-label={t('kundali.mobile.tabs.label')} className={styles.tabList}>
        {mobileTabIds.map((tab, index) => {
          const selected = tab === active;
          return (
            <Link
              key={tab}
              ref={(node) => {
                refs.current[tab] = node;
              }}
              id={tabId(tab)}
              role="tab"
              aria-selected={selected}
              aria-controls={selected ? PANEL_ID : undefined}
              tabIndex={selected ? 0 : -1}
              to={hrefFor(VIEW_OF_TAB[tab])}
              replace
              className={styles.tab}
              onKeyDown={(event) => onKeyDown(event, index)}
            >
              {tab === 'more' ? (
                <span className={styles.tabIcon} aria-hidden="true">
                  <Icon name="more" size={22} />
                </span>
              ) : (
                <ViewIcon view={VIEW_OF_TAB[tab] as KundaliViewId} size={20} />
              )}
              <span>{tab === 'chart' && chartLabel ? chartLabel : t(`kundali.mobile.tabs.${tab}`)}</span>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
