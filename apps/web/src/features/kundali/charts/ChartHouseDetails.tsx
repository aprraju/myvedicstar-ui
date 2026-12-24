import type { ChartHouse, ChartPlacement } from '@myvedicstar/contracts';
import { housesFromLagna } from '@myvedicstar/kundali-model/chart-layout';
import { planetLabel } from '@myvedicstar/kundali-model/planet-labels';
import { useEffect, useRef } from 'react';

import { useTranslation, useTranslator } from '../../../shared/i18n/I18nProvider';
import styles from './Charts.module.css';

const CHART_PLANETS = [
  'sun',
  'moon',
  'mars',
  'mercury',
  'jupiter',
  'venus',
  'saturn',
  'rahu',
  'ketu',
] as const;

/** A graha's name in the reader's language; anything else a chart places (Arudha padas, upagrahas) as the API names it. */
function usePlacementName() {
  const translator = useTranslator();
  return (planet: string) => {
    const id = planet.toLowerCase();
    return (CHART_PLANETS as readonly string[]).includes(id)
      ? planetLabel(translator, id as (typeof CHART_PLANETS)[number])
      : planet;
  };
}

function usePlacementText(showDegrees: boolean) {
  const { t } = useTranslation();
  const name = usePlacementName();
  return (placement: ChartPlacement) =>
    showDegrees
      ? t('kundali.charts.placement', { planet: name(placement.planet), degree: placement.degree })
      : name(placement.planet);
}

/**
 * Phones: the house a tap opened, in the chart's card right under the drawing (never a popover that can leave the
 * screen) — its number from the chart's first house, its sign and what is placed in it.
 */
export function ChartHouseDetail({
  houses,
  ascendantSign,
  sign,
  showDegrees,
  onClose,
}: {
  houses: readonly ChartHouse[];
  ascendantSign: string | undefined;
  sign: string;
  showDegrees: boolean;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const text = usePlacementText(showDegrees);
  const ref = useRef<HTMLDivElement>(null);
  // The chart fills the screen, so the answer to a tap can be below the fold: bring it into view.
  useEffect(() => {
    ref.current?.scrollIntoView?.({ block: 'nearest', behavior: 'smooth' });
  }, [sign]);
  const row = housesFromLagna(houses, ascendantSign).find(({ house }) => house.sign === sign);
  if (!row) return null;
  return (
    <div ref={ref} className={styles.houseDetail} data-testid="chart-house-detail">
      <div className={styles.houseDetailHeader}>
        <p className={styles.houseDetailTitle}>
          {t('kundali.mobile.chart.house', { house: row.bhava ?? row.number, sign: row.house.sign })}
        </p>
        <button type="button" className={styles.houseDetailClose} onClick={onClose}>
          {t('kundali.mobile.chart.close')}
        </button>
      </div>
      {row.house.placements.length === 0 ? (
        <p className={styles.houseDetailEmpty}>{t('kundali.mobile.chart.noPlanets')}</p>
      ) : (
        <ul className={styles.housePlanets}>
          {row.house.placements.map((placement) => (
            <li key={placement.planet}>{text(placement)}</li>
          ))}
        </ul>
      )}
    </div>
  );
}

/**
 * Phones: every house of a chart as a short three-column table (House · Sign · Planets) that fits the card: the
 * planets wrap inside their cell rather than pushing the table past the screen. `data-chart-houses` keeps the phone
 * table restyling (StackedTables) off it.
 */
export function ChartHousesTable({
  houses,
  ascendantSign,
  title,
  showDegrees,
}: {
  houses: readonly ChartHouse[];
  ascendantSign: string | undefined;
  title: string;
  showDegrees: boolean;
}) {
  const { t } = useTranslation();
  const text = usePlacementText(showDegrees);
  return (
    <table className={styles.phoneTable} data-chart-houses="">
      <caption className="visually-hidden">{t('kundali.charts.tableCaption', { chart: title })}</caption>
      <thead>
        <tr>
          <th scope="col">{t('kundali.charts.house')}</th>
          <th scope="col">{t('kundali.charts.sign')}</th>
          <th scope="col">{t('kundali.charts.placements')}</th>
        </tr>
      </thead>
      <tbody>
        {housesFromLagna(houses, ascendantSign).map(({ house, bhava, number }) => (
          <tr key={house.sign} data-lagna={bhava === 1 ? 'true' : undefined}>
            <th scope="row">{bhava ?? number}</th>
            <td>{bhava === 1 ? `${house.sign} (${t('kundali.charts.lagna')})` : house.sign}</td>
            <td>
              {house.placements.length === 0 ? (
                <span className={styles.phoneTableEmpty}>{t('kundali.charts.empty')}</span>
              ) : (
                house.placements.map(text).join(', ')
              )}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
