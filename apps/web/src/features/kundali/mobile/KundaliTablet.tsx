import { useTranslation } from '../../../shared/i18n/I18nProvider';
import { AssessmentHost } from '../assessment/AssessmentHost';
import { useDashas } from '../dashas/useDashas';
import { KUNDALI_VIEW_CONTENT, type KundaliViewContext } from '../navigation/KundaliViewContent';
import type { KundaliViewId } from '../navigation/kundaliViews';
import { GlanceCard } from '../overview/dashboard/GlanceCard';
import { KundaliDashboard } from '../overview/dashboard/KundaliDashboard';
import { usePlanets } from '../planets/usePlanets';
import { CardTone } from '../tone/CardTone';
import { KundaliTabBar, PANEL_ID, tabId } from './KundaliTabBar';
import styles from './KundaliTablet.module.css';
import { type MobileViewId, MORE_VIEW, tabletMoreViews, tabOfTabletView } from './mobileTabs';
import { MoreBack, MoreList } from './MoreList';

/**
 * The Kundali on a tablet (600-1023px): Kundali at a glance directly under the page title and the phone's five tabs under
 * it, both staying in view while the page scrolls; then the same pages as on wide screens. Nothing in the menu scrolls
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
  const planets = usePlanets(ctx.profileId);
  const dashas = useDashas(ctx.profileId, { system: 'vimshottari', at: null });
  const tab = tabOfTabletView(view);

  return (
    <div data-kundali-tablet="">
      <div className={styles.pinned}>
        <CardTone tone="keyFacts">
          <AssessmentHost
            title={t('kundali.dashboard.glance.title')}
            status={planets.status}
            data={planets.section}
            errorKind={planets.errorKind}
            reload={planets.reload}
          >
            {(data) => <GlanceCard planets={data} dashas={dashas.timeline} />}
          </AssessmentHost>
        </CardTone>
        <KundaliTabBar active={tab} chartLabel={t('kundali.nav.view.overview')} />
      </div>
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
        ) : view === 'overview' ? (
          <KundaliDashboard profileId={ctx.profileId} glance={false} />
        ) : (
          KUNDALI_VIEW_CONTENT[view]?.(ctx)
        )}
      </div>
    </div>
  );
}
