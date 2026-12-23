import { useAshtakavarga } from './ashtakavarga/useAshtakavarga';
import { useBala } from './bala/useBala';
import { useChart } from './charts/useChart';
import { useDashas } from './dashas/useDashas';
import { useDashaSystem } from './dashas/useDashaSystem';
import { useOverview } from './overview/useOverview';
import { usePlanets } from './planets/usePlanets';
import { useRemedies } from './remedies/useRemedies';
import { useTransits } from './transits/useTransits';
import { useVarshaphal } from './varshaphal/useVarshaphal';
import { useYogas } from './yogas/useYogas';

/** The Rashi chart, which the charts section opens on. */
const DEFAULT_CHART_DIVISIONS = 1;
const NAVAMSA_DIVISIONS = 9;

/**
 * Starts every section request for the profile named in the URL while the profile list is still loading, so a reload
 * of `/kundali?profile=…` fetches the list and the sections in parallel instead of one after the other. It renders
 * nothing and decides nothing: the page still shows the sections only once the list confirms the profile is the
 * caller's own, and a foreign id only produces the server's refusals, which are never shown. The hooks are the same
 * ones the sections use, so the requests share their cache entries and are not repeated.
 */
export function KundaliPrefetch({ profileId }: { profileId: string }) {
  const system = useDashaSystem();
  useOverview(profileId);
  usePlanets(profileId);
  useChart(profileId, DEFAULT_CHART_DIVISIONS);
  // The overview draws the Navamsa beside the Rashi chart.
  useChart(profileId, NAVAMSA_DIVISIONS);
  useBala(profileId);
  useYogas(profileId);
  useAshtakavarga(profileId);
  useTransits(profileId);
  useRemedies(profileId);
  useVarshaphal(profileId);
  useDashas(profileId, { system, at: null });
  return null;
}
