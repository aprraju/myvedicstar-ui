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
import { CardTone } from '../tone/CardTone';
import { DivisionalPage } from '../vargas/DivisionalPage';
import { LagnaChandraCharts } from '../vargas/LagnaChandraCharts';
import { DEFAULT_VIEW, type KundaliViewId, kundaliViewIds } from './kundaliViews';

/** What a Kundali page is given to render: the selected profile. */
export interface KundaliViewContext {
  profileId: string;
  profileName: string;
  profileRevision: number;
  /** Transit instants are rendered in UTC: the profile summary carries no timezone (KUN-10, KUN-11). */
  timeZoneId: string;
}

const dashas = (ctx: KundaliViewContext) => (
  <CardTone tone="dasha">
    <DashasSection profileId={ctx.profileId} />
  </CardTone>
);

// Keyed by profile so switching profiles never shows the previous one's readings or report.
const readings = (ctx: KundaliViewContext) => (
  <CardTone key={`i-${ctx.profileId}`} tone="readings">
    <KundaliInterpretations profileId={ctx.profileId} profileName={ctx.profileName} />
  </CardTone>
);

const reports = (ctx: KundaliViewContext) => (
  <CardTone key={`r-${ctx.profileId}`} tone="reports">
    <KundaliReports
      profileId={ctx.profileId}
      profileName={ctx.profileName}
      profileRevision={ctx.profileRevision}
    />
  </CardTone>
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
      <CardTone tone="charts">
        <LagnaChandraCharts profileId={ctx.profileId} />
      </CardTone>
      {sections('charts')(ctx)}
      <CardTone tone="houses">
        <BhavasPage profileId={ctx.profileId} />
      </CardTone>
    </>
  ),
  divisional: (ctx) => (
    <CardTone tone="charts">
      <DivisionalPage profileId={ctx.profileId} />
    </CardTone>
  ),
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
  kp: (ctx) => (
    <CardTone key={`kp-${ctx.profileId}`} tone="kp">
      <KpPage profileId={ctx.profileId} />
    </CardTone>
  ),
  jaimini: (ctx) => (
    <CardTone key={`jaimini-${ctx.profileId}`} tone="jaimini">
      <JaiminiPage profileId={ctx.profileId} />
    </CardTone>
  ),
  yogas: sections('yogas', 'remedies'),
  readings,
  reports,
};

/** The views that have content, in menu order. The default view always has content. */
export const availableKundaliViews: readonly KundaliViewId[] = kundaliViewIds.filter(
  (id) => id === DEFAULT_VIEW || KUNDALI_VIEW_CONTENT[id] !== undefined,
);
