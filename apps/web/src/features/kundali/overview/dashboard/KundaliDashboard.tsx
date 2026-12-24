import type { KundaliDashaTimeline, KundaliPlanets } from '@myvedicstar/contracts';

import { useTranslation } from '../../../../shared/i18n/I18nProvider';
import { AssessmentHost } from '../../assessment/AssessmentHost';
import { useDashas } from '../../dashas/useDashas';
import { usePlanets } from '../../planets/usePlanets';
import { CardTone } from '../../tone/CardTone';
import styles from './Dashboard.module.css';
import { GlanceCard } from './GlanceCard';
import { OverviewCharts } from './OverviewCharts';
import { PlanetTable } from './PlanetTable';
import { VimshottariCard } from './VimshottariCard';

/**
 * The Kundali overview page: the at-a-glance card, the Lagna and Navamsa charts side by side, the planet table and the
 * Vimshottari summary. Each block reads its own section and renders as it arrives; one failing never blanks another.
 * Pure presentation: every value is the server's, and an absent value is shown as unavailable, never guessed.
 */
export function KundaliDashboard({
  profileId,
  glance = true,
}: {
  profileId: string;
  /** Tablets show the at-a-glance card above the menu instead (KundaliTablet). */
  glance?: boolean;
}) {
  const { t } = useTranslation();
  const planets = usePlanets(profileId);
  const dashas = useDashas(profileId, { system: 'vimshottari', at: null });

  return (
    <div className={styles.dashboard}>
      <div className={styles.topRow} data-single={glance ? undefined : 'true'}>
        {glance && (
          <CardTone tone="keyFacts">
            <AssessmentHost
              title={t('kundali.dashboard.glance.title')}
              status={planets.status}
              data={planets.section}
              errorKind={planets.errorKind}
              reload={planets.reload}
            >
              {(data: KundaliPlanets) => <GlanceCard planets={data} dashas={dashas.timeline} />}
            </AssessmentHost>
          </CardTone>
        )}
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
      </div>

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
