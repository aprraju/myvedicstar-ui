import type { KundaliDashaTimeline, KundaliPlanets } from '@myvedicstar/contracts';

import { useTranslation } from '../../../../shared/i18n/I18nProvider';
import { AssessmentHost } from '../../assessment/AssessmentHost';
import { useDashas } from '../../dashas/useDashas';
import { usePlanets } from '../../planets/usePlanets';
import { CardTone } from '../../tone/CardTone';
import styles from './Dashboard.module.css';
import { OverviewCharts } from './OverviewCharts';
import { PlanetTable } from './PlanetTable';
import { VimshottariCard } from './VimshottariCard';

/**
 * The Kundali overview page: the Vimshottari summary, the Lagna and Navamsa charts side by side and the planet
 * table; the at-a-glance card is above every page (KundaliGlance). Each block reads its own section and renders as it arrives; one failing never blanks another.
 * Pure presentation: every value is the server's, and an absent value is shown as unavailable, never guessed.
 */
export function KundaliDashboard({ profileId }: { profileId: string }) {
  const { t } = useTranslation();
  const planets = usePlanets(profileId);
  const dashas = useDashas(profileId, { system: 'vimshottari', at: null });

  return (
    <div className={styles.dashboard}>
      <CardTone tone="dasha">
        <AssessmentHost
          title={t('kundali.dashboard.vimshottari.title')}
          status={dashas.status}
          data={dashas.timeline}
          errorKind={dashas.errorKind}
          reload={dashas.reload}
        >
          {(data: KundaliDashaTimeline) => <VimshottariCard timeline={data} profileId={profileId} />}
        </AssessmentHost>
      </CardTone>

      <CardTone tone="charts">
        <OverviewCharts profileId={profileId} planets={planets.section} />
      </CardTone>

      <CardTone tone="planets">
        <AssessmentHost
          title={t('kundali.dashboard.table.title')}
          status={planets.status}
          data={planets.section}
          errorKind={planets.errorKind}
          reload={planets.reload}
        >
          {(data: KundaliPlanets) => <PlanetTable planets={data} />}
        </AssessmentHost>
      </CardTone>
    </div>
  );
}
