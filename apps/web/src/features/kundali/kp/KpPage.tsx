import type { KpPlanet, KpPoint } from '@myvedicstar/contracts';
import { useId, useState } from 'react';

import { useTranslation } from '../../../shared/i18n/I18nProvider';
import { useFormatters } from '../../../shared/i18n/useFormatters';
import { useLocationState } from '../../location/LocationStateProvider';
import { AssessmentHost } from '../assessment/AssessmentHost';
import styles from './Kp.module.css';
import { KpSection } from './KpSection';
import { useKp, useKpRulingPlanets } from './useKp';

/** The KP page: the natal chart (loads on its own) and the ruling planets for the reader's selected location. */
export function KpPage({ profileId }: { profileId: string }) {
  const { t } = useTranslation();
  const kp = useKp(profileId);
  return (
    <>
      <AssessmentHost
        title={t('kundali.kp.title')}
        status={kp.status}
        data={kp.section}
        errorKind={kp.errorKind}
        reload={kp.reload}
      >
        {(data) => <KpSection section={data} />}
      </AssessmentHost>
      <RulingPlanets />
    </>
  );
}

/**
 * KP ruling planets at the moment the reader asks, for the location chosen in the app header. The instant is fixed
 * when the panel opens and moves only on "Update", so the time shown always matches the lords shown.
 */
function RulingPlanets() {
  const { t } = useTranslation();
  const format = useFormatters();
  const titleId = useId();
  const { location, openDialog } = useLocationState();
  const [at, setAt] = useState(() => new Date().toISOString());
  const place = location
    ? { latitude: location.latitude, longitude: location.longitude, timeZone: location.timeZone }
    : null;
  const query = useKpRulingPlanets(place, at);
  const lord = (planet: KpPlanet) => t(`kundali.kp.lord.${planet}`);
  const lords = (point: KpPoint) =>
    [point.signLord, point.starLord, point.subLord].map((planet) => lord(planet)).join(' · ');

  return (
    <section className={styles.block} aria-labelledby={titleId} data-testid="kp-ruling">
      <h2 className={styles.sectionTitle} id={titleId}>
        {t('kundali.kp.rulingTitle')}
      </h2>
      {!location ? (
        <div className={styles.actions}>
          <p className={styles.note}>{t('kundali.kp.rulingNoLocation')}</p>
          <button type="button" className={styles.button} onClick={openDialog}>
            {t('kundali.kp.chooseLocation')}
          </button>
        </div>
      ) : (
        <div className={styles.ruling}>
          <p className={styles.lede}>{t('kundali.kp.rulingIntro', { place: location.label })}</p>
          {query.isPending && <p className={styles.note}>{t('kundali.kp.rulingLoading')}</p>}
          {query.isError && (
            <p className={styles.note} role="alert">
              {t('kundali.kp.rulingError')}
            </p>
          )}
          {query.data && (
            <>
              <p className={styles.note}>
                {t('kundali.kp.rulingAt', { time: format.dateTime(query.data.at, location.timeZone) })}
              </p>
              <ul className={styles.rulingList} aria-label={t('kundali.kp.rulingList')}>
                {query.data.rulingPlanets.map((planet) => (
                  <li key={planet} className={styles.rulingItem}>
                    {lord(planet)}
                  </li>
                ))}
              </ul>
              <dl className={styles.note}>
                <dt>{t('kundali.kp.rulingAscendant')}</dt>
                <dd>
                  {query.data.ascendant
                    ? lords(query.data.ascendant)
                    : t('kundali.kp.rulingAscendantWithheld')}
                </dd>
                <dt>{t('kundali.kp.rulingMoon')}</dt>
                <dd>{lords(query.data.moon)}</dd>
                {query.data.dayLord && (
                  <>
                    <dt>{t('kundali.kp.dayLord')}</dt>
                    <dd>{lord(query.data.dayLord)}</dd>
                  </>
                )}
              </dl>
            </>
          )}
          <div className={styles.actions}>
            <button type="button" className={styles.button} onClick={() => setAt(new Date().toISOString())}>
              {t('kundali.kp.update')}
            </button>
            <button type="button" className={styles.button} onClick={openDialog}>
              {t('kundali.kp.chooseLocation')}
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
