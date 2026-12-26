import { todayIn } from '@myvedicstar/date-time';
import { buildDayOverview } from '@myvedicstar/domain-models';
import { useEffect, useId, useState } from 'react';
import { z } from 'zod';

import { Button } from '../../shared/components/Button';
import { Skeleton } from '../../shared/components/states';
import { useNow } from '../../shared/hooks/useNow';
import { useTranslation } from '../../shared/i18n/I18nProvider';
import { useFormatters } from '../../shared/i18n/useFormatters';
import { preferenceStorage } from '../../shared/storage/preference-storage';
import { PanchangPanel, PeriodList } from '../dashboard';
import { useLocationState } from '../location';
import { cityFor, HOME_CITIES, type HomeCity } from './cities';
import styles from './HomePanchang.module.css';
import { hasHomeDay, type HomeDay, loadHomeDay } from './panchang-data';

const CITY_KEY = 'home-city';
const cityIdSchema = z.enum(HOME_CITIES.map(({ id }) => id));
const cityOf = (id: string | undefined) => HOME_CITIES.find((city) => city.id === id);

/**
 * Today's auspicious times and Panchang for signed-out visitors, as the signed-in app shows them. The city is the one
 * chosen here before, else the closest to the location saved in this browser, else to the browser's time zone (which
 * needs no permission). A city's own page (`fixedCity`) shows that city, with its times to avoid too. The values are files of this website, so no API is open to the public.
 */
export default function HomePanchang({ fixedCity }: Readonly<{ fixedCity?: HomeCity }>) {
  const { t } = useTranslation();
  const format = useFormatters();
  const now = useNow();
  const selectId = useId();
  const { location } = useLocationState();
  const [chosen, setChosen] = useState(() => cityOf(preferenceStorage.read(CITY_KEY, cityIdSchema)));
  const city =
    fixedCity ??
    chosen ??
    cityFor(location ?? { timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone }, now);
  const date = todayIn(city.timeZone, now);
  const { loaded, retry } = useHomeDay(city.id, date);

  // The files end one day; then the page is as it was without the tiles.
  if (!hasHomeDay(city.id, date)) return null;
  const overview = loaded && buildDayOverview(loaded.day, city.timeZone, now, loaded.previous);

  const option = (item: HomeCity) => (
    <option key={item.id} value={item.id}>
      {'zone' in item ? `${item.name} (${t(item.zone)})` : item.name}
    </option>
  );
  return (
    <section className={styles.panchang} aria-label={t('home.panchang.label')}>
      {!fixedCity && (
        <div className={styles.city}>
          <label htmlFor={selectId}>{t('home.panchang.city')}</label>
          <select
            id={selectId}
            value={city.id}
            onChange={(event) => {
              const next = cityOf(event.target.value);
              setChosen(next);
              if (next) preferenceStorage.write(CITY_KEY, next.id);
            }}
          >
            <optgroup label={t('home.panchang.unitedStates')}>
              {HOME_CITIES.filter((item) => 'zone' in item).map(option)}
            </optgroup>
            <optgroup label={t('home.panchang.india')}>
              {HOME_CITIES.filter((item) => !('zone' in item)).map(option)}
            </optgroup>
          </select>
        </div>
      )}
      <div className={styles.tiles} aria-busy={loaded === undefined}>
        {loaded === null ? (
          <div className={styles.failed} role="alert">
            <p>{t('home.panchang.failed')}</p>
            <Button variant="secondary" onClick={retry}>
              {t('states.retry')}
            </Button>
          </div>
        ) : overview ? (
          <>
            <PeriodList
              id="home-auspicious"
              tone="favorable"
              title={t('dashboard.auspiciousTitle', { day: format.day(date) })}
              subtitle={t('dashboard.auspiciousSubtitle')}
              items={overview.auspicious}
              glossary={loaded.glossary}
              timeZone={city.timeZone}
              date={date}
            />
            {fixedCity && (
              <PeriodList
                id="city-avoid"
                tone="caution"
                title={t('dashboard.avoidTitle', { day: format.day(date) })}
                subtitle={t('dashboard.avoidSubtitle')}
                items={overview.avoid}
                glossary={loaded.glossary}
                timeZone={city.timeZone}
                date={date}
              />
            )}
            <PanchangPanel dashboard={overview} glossary={loaded.glossary} timeZone={city.timeZone} />
          </>
        ) : (
          <>
            <Skeleton height="17rem" />
            <Skeleton height="26rem" />
          </>
        )}
      </div>
      <p className={styles.note}>{t('home.panchang.note', { city: city.name })}</p>
    </section>
  );
}

/** The day's data: undefined while loading, null when it could not be loaded. */
function useHomeDay(cityId: string, date: string) {
  const [attempt, setAttempt] = useState(0);
  const key = `${cityId}.${date}.${attempt}`;
  const [result, setResult] = useState<{ key: string; day: HomeDay | null }>();
  useEffect(() => {
    if (!hasHomeDay(cityId, date)) return;
    let current = true;
    loadHomeDay(cityId, date).then(
      (day) => current && setResult({ key, day }),
      () => current && setResult({ key, day: null }),
    );
    return () => {
      current = false;
    };
  }, [cityId, date, key]);
  return { loaded: result?.key === key ? result.day : undefined, retry: () => setAttempt(attempt + 1) };
}
