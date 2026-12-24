import type { KundaliPlanets, Planet, PlanetDetail } from '@myvedicstar/contracts';
import { lordName } from '@myvedicstar/kundali-model/lords';
import { dms } from '@myvedicstar/kundali-model/overview-format';
import { dignityLabel, planetLabel, relationshipLabel } from '@myvedicstar/kundali-model/planet-labels';
import { Fragment, useId, useState } from 'react';

import { useTranslation, useTranslator } from '../../../../shared/i18n/I18nProvider';
import { CardHead } from '../../tone/CardHead';
import styles from './Dashboard.module.css';

const COLUMN_COUNT = 11;

/** A missing fact, said as such. The planets page carries the reason; the compact table names only the absence. */
function NotAvailable() {
  const { t } = useTranslation();
  return (
    <span className={styles.muted} title={t('kundali.dashboard.notAvailableLong')}>
      {t('kundali.dashboard.notAvailable')}
    </span>
  );
}

const show = <T,>(value: T | undefined, render: (value: T) => React.ReactNode) =>
  value === undefined ? <NotAvailable /> : render(value);

/** A yes/no flag. Absent is unknown, not "no". */
function Flag({ value, label }: { value: boolean | undefined; label: string }) {
  const { t } = useTranslation();
  if (value === undefined) return <NotAvailable />;
  return value ? (
    <span className={styles.flagOn} aria-label={label}>
      {t('kundali.dashboard.table.yes')}
    </span>
  ) : (
    <span className={styles.muted} aria-label={t('kundali.dashboard.table.noLabel', { label })}>
      {t('kundali.dashboard.table.no')}
    </span>
  );
}

const houseList = (houses: readonly number[]) => houses.join(', ');

/** The expandable details of one graha: houses lorded, house occupied, houses aspected, and grahas aspecting it. */
function PlanetDetails({ row, all }: { row: PlanetDetail; all: readonly PlanetDetail[] }) {
  const { t } = useTranslation();
  const translator = useTranslator();
  // The server's own list when it sends one; otherwise inverted from the other rows' aspects.
  const aspectedBy =
    row.aspectedBy ??
    all
      .filter((other) => other.aspects?.some((aspect) => aspect.to === row.planet && aspect.type === 'full'))
      .map((other) => other.planet);
  // Whether anyone's aspects are known at all: with none, "aspected by nobody" would be a claim we cannot make.
  const aspectsKnown = row.aspectedBy !== undefined || all.some((other) => other.aspects !== undefined);
  const names = (planets: readonly Planet[]) =>
    planets.length === 0
      ? t('kundali.dashboard.table.none')
      : planets.map((other) => planetLabel(translator, other)).join(', ');
  const relation = row.signLordRelation;

  return (
    <dl className={styles.detailList}>
      <div>
        <dt>{t('kundali.dashboard.table.lordOf')}</dt>
        <dd>
          {show(row.lordOfHouses, (houses) =>
            houses.length === 0 ? t('kundali.dashboard.table.lordsNone') : houseList(houses),
          )}
        </dd>
      </div>
      <div>
        <dt>{t('kundali.dashboard.table.occupies')}</dt>
        <dd>{show(row.house, (house) => String(house))}</dd>
      </div>
      <div>
        <dt>{t('kundali.dashboard.table.aspectsHouses')}</dt>
        <dd>
          {show(row.aspectedHouses, (houses) =>
            houses.length === 0 ? t('kundali.dashboard.table.none') : houseList(houses),
          )}
        </dd>
      </div>
      {row.aspectedSigns !== undefined && (
        <div>
          <dt>{t('kundali.dashboard.table.aspectsSigns')}</dt>
          <dd>{row.aspectedSigns.join(', ')}</dd>
        </div>
      )}
      {row.aspects !== undefined && (
        <div>
          <dt>{t('kundali.dashboard.table.aspectsGrahas')}</dt>
          <dd>{names(row.aspects.map((aspect) => aspect.to))}</dd>
        </div>
      )}
      <div>
        <dt>{t('kundali.dashboard.table.aspectedBy')}</dt>
        <dd>{aspectsKnown ? names(aspectedBy) : <NotAvailable />}</dd>
      </div>
      {row.conjunctions !== undefined && (
        <div>
          <dt>{t('kundali.dashboard.table.conjunct')}</dt>
          <dd>{names(row.conjunctions)}</dd>
        </div>
      )}
      {row.signLord !== undefined && (
        <div>
          <dt>{t('kundali.dashboard.table.lordRelation')}</dt>
          <dd>
            {row.signLord === row.planet
              ? t('kundali.planets.relation.ownSign')
              : relation
                ? t('kundali.planets.relation.toLord', {
                    lord: planetLabel(translator, row.signLord),
                    compound: relationshipLabel(translator, relation.compound),
                    natural: relationshipLabel(translator, relation.natural),
                    temporal: relationshipLabel(translator, relation.temporal),
                  })
                : t('kundali.planets.relation.lordOnly', { lord: planetLabel(translator, row.signLord) })}
          </dd>
        </div>
      )}
      {(row.sunDistance !== undefined || row.planet === 'sun') && (
        <div>
          <dt>{t('kundali.dashboard.table.combustion')}</dt>
          <dd>
            {row.planet === 'sun'
              ? t('kundali.planets.combustSun')
              : row.combustionOrb === undefined
                ? t('kundali.planets.combustNoOrb', { distance: (row.sunDistance ?? 0).toFixed(1) })
                : t('kundali.planets.combustBasis', {
                    distance: (row.sunDistance ?? 0).toFixed(1),
                    orb: row.combustionOrb,
                  })}
          </dd>
        </div>
      )}
    </dl>
  );
}

/**
 * The overview planet table: the Lagna first, then each graha with combustion, retrogression, sign, longitude in the
 * sign (D°M′S″), nakshatra, pada, nakshatra lord, sign lord, dignity and house. A row opens to its lordships and
 * aspects. Values are the server's; the only arithmetic here is formatting the degree and inverting the aspect list.
 */
export function PlanetTable({ planets }: { planets: KundaliPlanets }) {
  const { t } = useTranslation();
  const translator = useTranslator();
  const [open, setOpen] = useState<ReadonlySet<Planet>>(new Set());
  const baseId = useId();
  const lagna = planets.ascendant;

  const toggle = (planet: Planet) =>
    setOpen((previous) => {
      const next = new Set(previous);
      if (next.has(planet)) next.delete(planet);
      else next.add(planet);
      return next;
    });

  return (
    <section className={styles.card} aria-labelledby="kundali-planet-table-heading">
      <CardHead id="kundali-planet-table-heading" title={t('kundali.dashboard.table.title')} />
      <div className={styles.tableScroll}>
        <table className={styles.table}>
          <caption className="visually-hidden">{t('kundali.dashboard.table.caption')}</caption>
          <thead>
            <tr>
              <th scope="col">{t('kundali.dashboard.table.planet')}</th>
              <th scope="col">
                <abbr title={t('kundali.dashboard.table.combust')}>{t('kundali.charts.combustMark')}</abbr>
              </th>
              <th scope="col">
                <abbr title={t('kundali.dashboard.table.retrograde')}>
                  {t('kundali.charts.retrogradeMark')}
                </abbr>
              </th>
              <th scope="col">{t('kundali.dashboard.table.sign')}</th>
              <th scope="col">{t('kundali.dashboard.table.longitude')}</th>
              <th scope="col">{t('kundali.dashboard.table.nakshatra')}</th>
              <th scope="col">{t('kundali.dashboard.table.pada')}</th>
              <th scope="col">{t('kundali.dashboard.table.nakshatraLord')}</th>
              <th scope="col">{t('kundali.dashboard.table.signLord')}</th>
              <th scope="col">{t('kundali.dashboard.table.dignity')}</th>
              <th scope="col">{t('kundali.dashboard.table.house')}</th>
            </tr>
          </thead>
          <tbody>
            {lagna && (
              <tr data-row="ascendant" className={styles.lagnaRow}>
                <th scope="row">{t('kundali.dashboard.table.ascendant')}</th>
                <td />
                <td />
                <td>{lagna.sign}</td>
                <td className={styles.numeric}>{dms(lagna.degreeInSign)}</td>
                <td>{lagna.nakshatra}</td>
                <td className={styles.numeric}>{lagna.pada}</td>
                <td>{lordName(translator, lagna.nakshatraLord)}</td>
                <td>{lordName(translator, lagna.signLord)}</td>
                <td />
                <td className={styles.numeric}>1</td>
              </tr>
            )}
            {planets.planets.map((row) => {
              const name = planetLabel(translator, row.planet);
              const isOpen = open.has(row.planet);
              const detailsId = `${baseId}-${row.planet}`;
              return (
                <Fragment key={row.planet}>
                  <tr data-row={row.planet}>
                    <th scope="row">
                      <button
                        type="button"
                        className={styles.rowToggle}
                        aria-expanded={isOpen}
                        aria-controls={detailsId}
                        onClick={() => toggle(row.planet)}
                      >
                        <span aria-hidden="true" className={styles.chevron} data-open={isOpen || undefined}>
                          ›
                        </span>
                        {name}
                      </button>
                    </th>
                    <td>
                      <Flag value={row.combust} label={t('kundali.dashboard.table.combust')} />
                    </td>
                    <td>
                      <Flag value={row.retrograde} label={t('kundali.dashboard.table.retrograde')} />
                    </td>
                    <td>{show(row.sign, (sign) => sign)}</td>
                    <td className={styles.numeric}>{show(row.degreeInSign, dms)}</td>
                    <td>{show(row.nakshatra, (nakshatra) => nakshatra)}</td>
                    <td className={styles.numeric}>{show(row.pada, (pada) => String(pada))}</td>
                    <td>{show(lordName(translator, row.nakshatraLord), (lord) => lord)}</td>
                    <td>{show(lordName(translator, row.signLord), (lord) => lord)}</td>
                    <td>
                      {show(row.dignity, (dignity) => (
                        <span className={styles.dignity} data-dignity={dignity}>
                          {dignityLabel(translator, dignity)}
                        </span>
                      ))}
                    </td>
                    <td className={styles.numeric}>{show(row.house, (house) => String(house))}</td>
                  </tr>
                  <tr id={detailsId} hidden={!isOpen} className={styles.detailRow}>
                    <td colSpan={COLUMN_COUNT}>
                      {isOpen && <PlanetDetails row={row} all={planets.planets} />}
                    </td>
                  </tr>
                </Fragment>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className={styles.legend}>
        {t('kundali.dashboard.table.legend', { houseSystem: planets.houseSystem })}
      </p>
    </section>
  );
}
