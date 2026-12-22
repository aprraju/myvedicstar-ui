import { type DivisionalChartResponse, isChartDrawable, isChartProvisional } from '@myvedicstar/contracts';

import { useTranslation } from '../../../shared/i18n/I18nProvider';
import { signKey } from './signs';
import styles from './Vargas.module.css';

/** Publication order of the grahas; a graha the engine withheld simply has no row. */
const GRAHA_ORDER = ['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn', 'Rahu', 'Ketu'];

/**
 * Planets (rows) by varga (columns), each cell the sign the planet occupies in that varga. Read straight from the
 * charts: the table cannot disagree with the grid because it has no other source.
 */
export function ShodashvargaTable({ vargas }: { vargas: readonly DivisionalChartResponse[] }) {
  const { t } = useTranslation();
  const signOf = (varga: DivisionalChartResponse, planet: string) =>
    varga.houses.flatMap((house) => house.placements).find((placement) => placement.planet === planet)?.sign;

  const present = new Set(
    vargas.flatMap((varga) => varga.houses.flatMap((h) => h.placements.map((p) => p.planet))),
  );
  const planets = GRAHA_ORDER.filter((planet) => present.has(planet));
  const anyProvisional = vargas.some(isChartProvisional);

  const cell = (sign: string | undefined, varga: DivisionalChartResponse) => {
    if (!isChartDrawable(varga)) return t('kundali.vargas.withheld');
    const key = signKey(sign);
    return key ? t(`kundali.ashtakavarga.signAbbr.${key}`) : t('kundali.vargas.withheld');
  };

  return (
    <div className={styles.tableScroll}>
      <table className={styles.table} data-testid="shodashvarga-table">
        <caption className={styles.caption}>{t('kundali.vargas.tableCaption')}</caption>
        <thead>
          <tr>
            <th scope="col">{t('kundali.vargas.bodyHeader')}</th>
            {vargas.map((varga) => (
              <th scope="col" key={varga.divisional} title={varga.method}>
                {isChartProvisional(varga)
                  ? t('kundali.vargas.provisionalMark', { varga: varga.divisional })
                  : varga.divisional}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          <tr>
            <th scope="row">{t('kundali.vargas.ascendant')}</th>
            {vargas.map((varga) => (
              <td key={varga.divisional}>{cell(varga.ascendantSign, varga)}</td>
            ))}
          </tr>
          {planets.map((planet) => (
            <tr key={planet}>
              <th scope="row">{planet}</th>
              {vargas.map((varga) => (
                <td key={varga.divisional}>{cell(signOf(varga, planet), varga)}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {anyProvisional && <p className={styles.note}>{t('kundali.vargas.provisionalNote')}</p>}
    </div>
  );
}
