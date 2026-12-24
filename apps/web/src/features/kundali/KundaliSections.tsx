import { varshaphalState } from '@myvedicstar/contracts';

import { useTranslation } from '../../shared/i18n/I18nProvider';
import { AshtakavargaSection } from './ashtakavarga/AshtakavargaSection';
import { useAshtakavarga } from './ashtakavarga/useAshtakavarga';
import { AssessmentHost } from './assessment/AssessmentHost';
import { BalaSection } from './bala/BalaSection';
import { useBala } from './bala/useBala';
import { useCapabilities } from './capabilities/useCapabilities';
import { ChartsSection } from './charts/ChartsSection';
import { useChart } from './charts/useChart';
import { GocharSection } from './gochar/GocharSection';
import styles from './Kundali.module.css';
import { OverviewSection } from './overview/OverviewSection';
import { useOverview } from './overview/useOverview';
import { PlanetsSection } from './planets/PlanetsSection';
import { usePlanets } from './planets/usePlanets';
import { RemediesSection } from './remedies/RemediesSection';
import { useRemedies } from './remedies/useRemedies';
import { CardTone } from './tone/CardTone';
import { TransitsSection } from './transits/TransitsSection';
import { useTransits } from './transits/useTransits';
import { useVarshaphal } from './varshaphal/useVarshaphal';
import { VarshaphalSection } from './varshaphal/VarshaphalSection';
import { useYogas } from './yogas/useYogas';
import { YogasSection } from './yogas/YogasSection';

/**
 * The assessment body of the Kundali route for one selected Astro Profile (KUN-10, KUN-11).
 *
 * Each section loads independently, so one unavailable or failing section never blanks the others: the yogas request
 * failing says nothing about Ashtakavarga. Availability is per section and comes from the server; the page decides
 * nothing about which sections should exist.
 *
 * The timezone is the profile's own, used only to render transit reference instants - never to convert calculation
 * input.
 */
/** The sections KundaliSections can render; a Kundali view picks a subset of them (see kundaliViews). */
const kundaliSectionKeys = [
  'overview',
  'charts',
  'planets',
  'bala',
  'yogas',
  'ashtakavarga',
  'transits',
  'remedies',
  'varshaphal',
] as const;
export type KundaliSectionKey = (typeof kundaliSectionKeys)[number];

export function KundaliSections({
  profileId,
  timeZoneId,
  only = kundaliSectionKeys,
}: {
  profileId: string;
  timeZoneId: string;
  /** Which sections to render, in page order. Defaults to all of them. */
  only?: readonly KundaliSectionKey[];
}) {
  const show = (key: KundaliSectionKey) => only.includes(key);
  const { t } = useTranslation();
  const overview = useOverview(profileId);
  const capabilities = useCapabilities();
  const planets = usePlanets(profileId);
  const bala = useBala(profileId);
  const yogas = useYogas(profileId);
  const ashtakavarga = useAshtakavarga(profileId);
  const transits = useTransits(profileId);
  const remedies = useRemedies(profileId);
  // KUN-14: the annual chart, or the server's capability gap. It becomes a chart only when the payload reports
  // `computed`, and nothing here can construct one (ui#123).
  const varshaphal = useVarshaphal(profileId);
  // The charts section opens on the Rashi chart (D1) but can only mount once the capability boundary has arrived;
  // requesting D1 here runs the two in parallel. ChartsSection reads the same cache entry.
  useChart(profileId, 1);

  return (
    <div className={styles.sections}>
      {/* KUN-03/04: who the chart is for and what could be calculated, before any section that reads from it. */}
      {show('overview') && (
        <CardTone tone="keyFacts">
          {' '}
          <AssessmentHost
            title={t('kundali.overview.title')}
            status={overview.status}
            data={overview.overview}
            errorKind={overview.errorKind}
            reload={overview.reload}
          >
            {(data) => <OverviewSection overview={data} />}
          </AssessmentHost>
        </CardTone>
      )}

      {/* KUN-07: the picker needs the capability boundary to label each division honestly, so it waits for it. */}
      {show('charts') && (
        <CardTone tone="charts">
          {' '}
          <AssessmentHost
            title={t('kundali.charts.title')}
            status={capabilities.status}
            data={capabilities.capabilities}
            errorKind={capabilities.errorKind}
            reload={capabilities.reload}
          >
            {(data) => <ChartsSection profileId={profileId} capabilities={data} />}
          </AssessmentHost>
        </CardTone>
      )}

      {show('planets') && (
        <CardTone tone="planets">
          {' '}
          <AssessmentHost
            title={t('kundali.planets.title')}
            status={planets.status}
            data={planets.section}
            errorKind={planets.errorKind}
            reload={planets.reload}
          >
            {(data) => <PlanetsSection section={data} />}
          </AssessmentHost>
        </CardTone>
      )}

      {show('bala') && (
        <CardTone tone="strength">
          {' '}
          <AssessmentHost
            title={t('kundali.bala.title')}
            status={bala.status}
            data={bala.section}
            errorKind={bala.errorKind}
            reload={bala.reload}
          >
            {(data) => <BalaSection section={data} />}
          </AssessmentHost>
        </CardTone>
      )}

      {show('yogas') && (
        <CardTone tone="yogas">
          {' '}
          <AssessmentHost
            title={t('kundali.yogas.title')}
            status={yogas.status}
            data={yogas.yogas}
            errorKind={yogas.errorKind}
            reload={yogas.reload}
          >
            {(data) => <YogasSection yogas={data} timeZoneId={timeZoneId} />}
          </AssessmentHost>
        </CardTone>
      )}

      {show('ashtakavarga') && (
        <CardTone tone="ashtakavarga">
          {' '}
          <AssessmentHost
            title={t('kundali.ashtakavarga.title')}
            status={ashtakavarga.status}
            data={ashtakavarga.ashtakavarga}
            errorKind={ashtakavarga.errorKind}
            reload={ashtakavarga.reload}
          >
            {(data) => <AshtakavargaSection ashtakavarga={data} />}
          </AssessmentHost>
        </CardTone>
      )}

      {show('transits') && (
        <CardTone tone="transits">
          <GocharSection profileId={profileId} />
        </CardTone>
      )}

      {show('transits') && (
        <CardTone tone="transits">
          {' '}
          <AssessmentHost
            title={t('kundali.transits.title')}
            status={transits.status}
            data={transits.section}
            errorKind={transits.errorKind}
            reload={transits.reload}
          >
            {(data) => <TransitsSection section={data} timeZoneId={timeZoneId} />}
          </AssessmentHost>
        </CardTone>
      )}

      {/* KUN-16 is optional and collapsible: it loads like every other section, but renders closed so an optional
          practice list never displaces the assessment the user came for. */}
      {show('remedies') && (
        <CardTone tone="remedies">
          {' '}
          <AssessmentHost
            title={t('kundali.remedies.title')}
            status={remedies.status}
            data={remedies.section}
            errorKind={remedies.errorKind}
            reload={remedies.reload}
          >
            {(data) => <RemediesSection section={data} />}
          </AssessmentHost>
        </CardTone>
      )}

      {show('varshaphal') && (
        <CardTone tone="varshaphal">
          {' '}
          <AssessmentHost
            title={t('kundali.varshaphal.title')}
            status={varshaphal.status}
            data={varshaphal.response}
            errorKind={varshaphal.errorKind}
            reload={varshaphal.reload}
          >
            {(data) => (
              <VarshaphalSection title={t('kundali.varshaphal.title')} state={varshaphalState(data)} />
            )}
          </AssessmentHost>
        </CardTone>
      )}
    </div>
  );
}
