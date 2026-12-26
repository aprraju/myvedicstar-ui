import type { KpPlanet, KpPoint } from '@myvedicstar/contracts';
import { type SelectedLocation } from '@myvedicstar/domain-models';
import { toAccountLocation, useAccountSettings } from '@myvedicstar/query-cache';
import { useEffect, useId, useState } from 'react';

import { useAuth } from '../../../shared/auth';
import { hasBlockingError } from '../../../shared/errors/query-error';
import { useTranslation } from '../../../shared/i18n/I18nProvider';
import { useFormatters } from '../../../shared/i18n/useFormatters';
import { useServices } from '../../../shared/services/ServicesContext';
import { useLocationState } from '../../location/LocationStateProvider';
import { AssessmentHost } from '../assessment/AssessmentHost';
import { CardHead } from '../tone/CardHead';
import styles from './Kp.module.css';
import { KpSection } from './KpSection';
import { useKp, useKpRulingPlanets } from './useKp';

/** The KP page: the natal chart (loads on its own) and the ruling planets for the reader's default location. */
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
 * The place the ruling planets are read for: the default location in Settings, else the app's current location. A place
 * picked here applies to this panel only, so the rest of the app keeps its own; when the app has no location at all, the
 * pick becomes the app's too.
 */
function useRulingLocation() {
  const { api } = useServices();
  const { user } = useAuth();
  const { query: settings } = useAccountSettings(api, user?.id);
  const { location: appLocation, select, openDialog, overrideSelect } = useLocationState();
  const [picked, setPicked] = useState<SelectedLocation | null>(null);

  const saved = settings.data?.defaultLocation;
  const fallback = saved ? toAccountLocation(saved) : appLocation;
  const hasFallback = fallback !== null;
  useEffect(() => {
    overrideSelect((next) => {
      setPicked(next);
      if (!hasFallback) select(next);
    });
    return () => overrideSelect(null);
  }, [overrideSelect, select, hasFallback]);

  return { location: picked ?? fallback, pending: picked === null && settings.isLoading, openDialog };
}

/**
 * KP ruling planets at the moment the reader asks, for the reader's default location. The instant is fixed
 * when the panel opens and moves only on "Update", so the time shown always matches the lords shown.
 */
function RulingPlanets() {
  const { t } = useTranslation();
  const format = useFormatters();
  const titleId = useId();
  const { location, pending, openDialog } = useRulingLocation();
  const [at, setAt] = useState(() => new Date().toISOString());
  const place =
    location && !pending
      ? { latitude: location.latitude, longitude: location.longitude, timeZone: location.timeZone }
      : null;
  const query = useKpRulingPlanets(place, at);
  const lord = (planet: KpPlanet) => t(`kundali.kp.lord.${planet}`);
  const lords = (point: KpPoint) =>
    [point.signLord, point.starLord, point.subLord].map((planet) => lord(planet)).join(' · ');

  return (
    <section className={styles.rulingCard} aria-labelledby={titleId} data-testid="kp-ruling">
      <CardHead id={titleId} title={t('kundali.kp.rulingTitle')} />
      {pending ? (
        <p className={styles.note}>{t('kundali.kp.rulingLoading')}</p>
      ) : !location ? (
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
          {hasBlockingError(query) && (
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
