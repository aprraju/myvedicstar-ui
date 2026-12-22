import type { DashaSystem } from '@myvedicstar/contracts';
import type { ReactNode } from 'react';

import { BhavasPage } from '../bhavas/BhavasPage';
import { DashasSection } from '../dashas/DashasSection';
import { type DetailsSectionKey, KundaliDetailsSections } from '../details/KundaliDetailsSections';
import { KundaliInterpretations } from '../interpretations/KundaliInterpretations';
import { JaiminiPage } from '../jaimini/JaiminiPage';
import { KpPage } from '../kp/KpPage';
import { type KundaliSectionKey, KundaliSections } from '../KundaliSections';
import { KundaliDashboard } from '../overview/dashboard/KundaliDashboard';
import { KundaliReports } from '../reports/KundaliReports';
import { DivisionalPage } from '../vargas/DivisionalPage';
import { LagnaChandraCharts } from '../vargas/LagnaChandraCharts';
import { DEFAULT_VIEW, type KundaliViewId, kundaliViewIds } from './kundaliViews';

/** What a Kundali page is given to render: the selected profile and the page-level choices held in the URL. */
export interface KundaliViewContext {
  profileId: string;
  profileName: string;
  profileRevision: number;
  /** Transit instants are rendered in UTC: the profile summary carries no timezone (KUN-10, KUN-11). */
  timeZoneId: string;
  system: DashaSystem;
  onSystemChange: (system: DashaSystem) => void;
}

const dashas = (ctx: KundaliViewContext) => (
  <DashasSection profileId={ctx.profileId} system={ctx.system} onSystemChange={ctx.onSystemChange} />
);

const reports = (ctx: KundaliViewContext) => (
  <>
    {/* Keyed by profile so switching profiles never shows the previous one's readings or report. */}
    <KundaliInterpretations
      key={`i-${ctx.profileId}`}
      profileId={ctx.profileId}
      profileName={ctx.profileName}
    />
    <KundaliReports
      key={`r-${ctx.profileId}`}
      profileId={ctx.profileId}
      profileName={ctx.profileName}
      profileRevision={ctx.profileRevision}
    />
  </>
);

const sections =
  (...only: KundaliSectionKey[]) =>
  (ctx: KundaliViewContext) => (
    <KundaliSections profileId={ctx.profileId} timeZoneId={ctx.timeZoneId} only={only} />
  );

const details =
  (...only: DetailsSectionKey[]) =>
  (ctx: KundaliViewContext) => <KundaliDetailsSections profileId={ctx.profileId} only={only} />;

/**
 * The content of each Kundali page. Every section keeps loading on its own (one failing never blanks another), and a
 * page lists only sections that exist: a view id with no entry here is not offered in the menu.
 */
export const KUNDALI_VIEW_CONTENT: Partial<Record<KundaliViewId, (ctx: KundaliViewContext) => ReactNode>> = {
  overview: (ctx) => <KundaliDashboard profileId={ctx.profileId} />,
  basic: details('basic', 'avakhada'),
  charts: (ctx) => (
    <>
      <LagnaChandraCharts profileId={ctx.profileId} />
      {sections('charts')(ctx)}
      <BhavasPage profileId={ctx.profileId} />
    </>
  ),
  divisional: (ctx) => <DivisionalPage profileId={ctx.profileId} />,
  planets: (ctx) => (
    <>
      {sections('planets')(ctx)}
      {details('friendship', 'avasthas')(ctx)}
    </>
  ),
  strength: sections('bala'),
  ashtakavarga: sections('ashtakavarga'),
  dashas,
  transits: sections('transits', 'varshaphal'),
  kp: (ctx) => <KpPage key={`kp-${ctx.profileId}`} profileId={ctx.profileId} />,
  jaimini: (ctx) => (
    <>
      {details('karakas')(ctx)}
      <JaiminiPage key={`jaimini-${ctx.profileId}`} profileId={ctx.profileId} />
    </>
  ),
  yogas: sections('yogas', 'remedies'),
  reports,
  // One long page with every section, for reading straight through or printing.
  all: (ctx) => (
    <>
      <KundaliDashboard profileId={ctx.profileId} />
      {details('basic', 'avakhada')(ctx)}
      <KundaliSections profileId={ctx.profileId} timeZoneId={ctx.timeZoneId} />
      <DivisionalPage profileId={ctx.profileId} />
      {details('friendship', 'avasthas', 'karakas')(ctx)}
      <BhavasPage profileId={ctx.profileId} />
      {dashas(ctx)}
      {reports(ctx)}
    </>
  ),
};

/** The views that have content, in menu order. The default view always has content. */
export const availableKundaliViews: readonly KundaliViewId[] = kundaliViewIds.filter(
  (id) => id === DEFAULT_VIEW || KUNDALI_VIEW_CONTENT[id] !== undefined,
);
