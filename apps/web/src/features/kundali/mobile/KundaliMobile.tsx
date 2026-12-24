import { type MobileViewId, MORE_VIEW, tabOfView } from '@myvedicstar/kundali-model/mobile-tabs';
import type { KundaliViewId } from '@myvedicstar/kundali-model/views';
import type { ReactNode } from 'react';

import { KundaliPhoneProfile } from '../../kundali-profile';
import { type SectionDisclosure, SectionDisclosureContext } from '../assessment/sectionDisclosure';
import { DashasSection } from '../dashas/DashasSection';
import { KundaliDetailsSections } from '../details/KundaliDetailsSections';
import { KundaliSections } from '../KundaliSections';
import { KUNDALI_VIEW_CONTENT, type KundaliViewContext } from '../navigation/KundaliViewContent';
import { KundaliReports } from '../reports/KundaliReports';
import { CardTone } from '../tone/CardTone';
import { LazyMount } from '../vargas/LazyMount';
import { DashaNowCard } from './DashaNowCard';
import { KeyFactsStrip } from './KeyFactsStrip';
import styles from './KundaliMobile.module.css';
import { KundaliTabBar, PANEL_ID, tabId } from './KundaliTabBar';
import { MobileChartPanel } from './MobileChartPanel';
import { MoreBack, MoreList } from './MoreList';
import { PlanetCards } from './PlanetCards';
import { StackedTables } from './StackedTables';

const FOLDED: SectionDisclosure = { collapsible: true, defaultOpen: false };
const OPEN: SectionDisclosure = { collapsible: true, defaultOpen: true };

/** More pages with several long sections open on their first one; the rest start folded. */
const MORE_DISCLOSURE: Partial<Record<KundaliViewId, SectionDisclosure>> = {
  basic: { collapsible: true, defaultOpen: ['kundali-basic-details-heading'] },
  jaimini: { collapsible: true, defaultOpen: ['kundali-karakas-heading'] },
};

/** Strength: the Shadbala and Ashtakavarga grids keep their columns and scroll sideways with the first column pinned. */
const grids = (content: ReactNode) => <div className={styles.grids}>{content}</div>;

/** The pages that read differently on a phone; every other page is the shared content, folded and stacked. */
function phoneContent(view: MobileViewId, ctx: KundaliViewContext, available: readonly KundaliViewId[]) {
  switch (view) {
    case MORE_VIEW:
      return <MoreList available={available} />;
    case 'overview':
    case 'charts':
      return (
        <CardTone tone="charts">
          <MobileChartPanel profileId={ctx.profileId} />
        </CardTone>
      );
    case 'planets':
      return (
        <>
          <MoreBack />
          <CardTone tone="planets">
            <PlanetCards profileId={ctx.profileId} />
          </CardTone>
          <SectionDisclosureContext.Provider value={FOLDED}>
            <StackedTables>
              <KundaliDetailsSections profileId={ctx.profileId} only={['friendship', 'avasthas']} />
            </StackedTables>
          </SectionDisclosureContext.Provider>
        </>
      );
    case 'dashas':
      return (
        <CardTone tone="dasha">
          <DashaNowCard profileId={ctx.profileId} />
          <DashasSection profileId={ctx.profileId} />
        </CardTone>
      );
    case 'strength':
      return (
        <SectionDisclosureContext.Provider value={OPEN}>
          <MoreBack />
          {grids(
            <>
              <KundaliSections profileId={ctx.profileId} timeZoneId={ctx.timeZoneId} only={['bala']} />
              <LazyMount minBlockSize="20rem">
                <KundaliSections
                  profileId={ctx.profileId}
                  timeZoneId={ctx.timeZoneId}
                  only={['ashtakavarga']}
                />
              </LazyMount>
            </>,
          )}
        </SectionDisclosureContext.Provider>
      );
    case 'ashtakavarga':
      return (
        <SectionDisclosureContext.Provider value={OPEN}>
          <MoreBack />
          {grids(
            <KundaliSections profileId={ctx.profileId} timeZoneId={ctx.timeZoneId} only={['ashtakavarga']} />,
          )}
        </SectionDisclosureContext.Provider>
      );
    case 'reports':
      return (
        <>
          <MoreBack />
          <CardTone key={`r-${ctx.profileId}`} tone="reports">
            <KundaliReports
              profileId={ctx.profileId}
              profileName={ctx.profileName}
              profileRevision={ctx.profileRevision}
              phone
            />
          </CardTone>
        </>
      );
    default:
      return (
        <>
          {/* Basic details and Divisional charts have tabs of their own; the other pages are under More. */}
          {tabOfView(view) === 'more' && <MoreBack />}
          <SectionDisclosureContext.Provider value={MORE_DISCLOSURE[view] ?? OPEN}>
            <StackedTables>{KUNDALI_VIEW_CONTENT[view]?.(ctx)}</StackedTables>
          </SectionDisclosureContext.Provider>
        </>
      );
  }
}

/**
 * The Kundali on a phone (< 600px): the Astro Profile chooser, the key facts, the Kundali's five tabs (Chart, Basic details,
 * Dasha, Divisional, More) as a strip in the page that sticks under the header, and one page at a time. The page is the
 * URL's `view`, exactly as on wider screens, so links and reloads open the same page in either layout.
 *
 * The site's own bottom bar (the Panchang menu and More) stays on screen as on every page; the header's profile
 * chooser steps aside (SiteHeader, keyed on `data-kundali-mobile`) because the chooser here replaces it.
 */
export function KundaliMobile({
  view,
  ctx,
  available,
}: {
  view: MobileViewId;
  ctx: KundaliViewContext;
  available: readonly KundaliViewId[];
}) {
  const tab = tabOfView(view);
  return (
    <div className={styles.mobile} data-kundali-mobile="" data-view={view}>
      <KundaliPhoneProfile />
      <KeyFactsStrip profileId={ctx.profileId} />
      <KundaliTabBar active={tab} />
      <div
        role="tabpanel"
        id={PANEL_ID}
        aria-labelledby={tabId(tab)}
        className={styles.panel}
        // The panel's content changes with the tab: without a tab stop of its own, a keyboard user would land past it.
        tabIndex={0}
      >
        {phoneContent(view, ctx, available)}
      </div>
    </div>
  );
}
