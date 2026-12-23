import { type KeyboardEvent, useRef } from 'react';
import { Link, useNavigate } from 'react-router';

import { Icon, type IconName } from '../../../shared/components/Icon';
import { useTranslation } from '../../../shared/i18n/I18nProvider';
import styles from './KundaliMobile.module.css';
import { type MobileTabId, mobileTabIds, VIEW_OF_TAB } from './mobileTabs';
import { useViewHref } from './useViewHref';

const ICONS: Record<MobileTabId, IconName> = {
  chart: 'chartGrid',
  planets: 'sun',
  dasha: 'clock',
  strength: 'bars',
  more: 'more',
};

export const tabId = (tab: MobileTabId) => `kundali-tab-${tab}`;
export const PANEL_ID = 'kundali-tabpanel';

/**
 * The Kundali's tabs on a phone, fixed to the bottom of the screen in place of the site's bottom bar. Each tab is a
 * real link (the page lives in the URL), with tab semantics: one tab stop, arrow keys move between tabs, and the page
 * below is their tab panel.
 */
export function KundaliTabBar({ active }: { active: MobileTabId }) {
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
              <span className={styles.tabIcon} aria-hidden="true">
                <Icon name={ICONS[tab]} size={22} />
              </span>
              <span>{t(`kundali.mobile.tabs.${tab}`)}</span>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
