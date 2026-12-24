import {
  type MobileViewId,
  MORE_VIEW,
  tabletMoreViews,
  tabOfTabletView,
} from '@myvedicstar/kundali-model/mobile-tabs';
import type { KundaliViewId } from '@myvedicstar/kundali-model/views';

import { useTranslation } from '../../../shared/i18n/I18nProvider';
import { KUNDALI_VIEW_CONTENT, type KundaliViewContext } from '../navigation/KundaliViewContent';
import { KundaliGlance } from '../overview/dashboard/KundaliGlance';
import { KundaliTabBar, PANEL_ID, tabId } from './KundaliTabBar';
import styles from './KundaliTablet.module.css';
import { MoreBack, MoreList } from './MoreList';

/**
 * The Kundali on a tablet (600-1023px): Kundali at a glance directly under the page title, the phone's five tabs under
 * it, then the same pages as on wide screens. The whole page scrolls, as the Panchang page does. Nothing in the menu scrolls
 * sideways: the pages without a tab are listed under More.
 */
export function KundaliTablet({
  view,
  ctx,
  available,
}: {
  view: MobileViewId;
  ctx: KundaliViewContext;
  available: readonly KundaliViewId[];
}) {
  const { t } = useTranslation();
  const tab = tabOfTabletView(view);

  return (
    <div data-kundali-tablet="">
      <KundaliGlance profileId={ctx.profileId} inFlow>
        <KundaliTabBar active={tab} chartLabel={t('kundali.nav.view.overview')} />
      </KundaliGlance>
      <div
        role="tabpanel"
        id={PANEL_ID}
        aria-labelledby={tabId(tab)}
        className={styles.panel}
        data-view={view}
        // The panel's content changes with the tab: without a tab stop of its own, a keyboard user would land past it.
        tabIndex={0}
      >
        {tab === 'more' && view !== MORE_VIEW && <MoreBack />}
        {view === MORE_VIEW ? (
          <MoreList available={available} views={tabletMoreViews} />
        ) : (
          KUNDALI_VIEW_CONTENT[view]?.(ctx)
        )}
      </div>
    </div>
  );
}
