import type { PlanetDetail } from '@myvedicstar/contracts';

import { useTranslation, useTranslator } from '../../../shared/i18n/I18nProvider';
import { type CellView, reasonFor, resolveCell } from './cells';
import { ReasonText } from './MethodNotice';
import styles from './Planets.module.css';
import { aspectTypeLabel, dignityLabel, dignityScale, planetLabel, relationshipLabel } from './vocabulary';

/**
 * One table cell.
 *
 * There are exactly three renderings and no fourth: a value, an explicitly unavailable cell with its reason, or a
 * fact that is not applicable at all (a flag that is simply false). Nothing renders as a dash, a blank or a zero.
 * The reason is always present for an unavailable cell and is announced to assistive technology.
 */
function Cell<T>({
  view,
  column,
  children,
}: {
  view: CellView<T>;
  column: string;
  children: (value: T) => React.ReactNode;
}) {
  const { t } = useTranslation();

  if (view.kind === 'unavailable') {
    return (
      <td className={styles.unavailableCell} data-state="unavailable">
        <span className={styles.unavailable}>{t('kundali.overview.unavailable')}</span>
        <ReasonText reason={view.reason} />
        <span className="visually-hidden"> — {column}</span>
      </td>
    );
  }

  return <td data-state="value">{children(view.value)}</td>;
}

/** Sign, degree and the combined position, all read from the payload — never derived from each other here. */
function PositionCells({ planet }: { planet: PlanetDetail }) {
  const { t } = useTranslation();

  // Sign and degree are separate facts. A sign with no degree is a legitimate engine answer, so each is resolved on its
  // own rather than printing "Leo, —".
  return (
    <>
      <Cell view={resolveCell(planet, 'sign', planet.sign)} column={t('kundali.planets.column.sign')}>
        {(sign) => sign}
      </Cell>
      <Cell
        view={resolveCell(planet, 'degreeInSign', planet.degreeInSign)}
        column={t('kundali.planets.column.degree')}
      >
        {(degree) => <span className={styles.numeric}>{t('kundali.planets.degreeValue', { degree })}</span>}
      </Cell>
    </>
  );
}

function NakshatraCell({ planet }: { planet: PlanetDetail }) {
  const { t } = useTranslation();

  if (planet.nakshatra === undefined) {
    return (
      <Cell view={resolveCell(planet, 'nakshatra', undefined)} column={t('kundali.planets.column.nakshatra')}>
        {() => null}
      </Cell>
    );
  }

  if (planet.pada === undefined) {
    // The nakshatra is known but its pada is not. That is a partial answer and is labelled as such instead of
    // printing the nakshatra alone and letting the reader assume the pada was resolved.
    return (
      <td data-state="partial">
        {planet.nakshatra}
        <span className={styles.unavailable}>
          {' — '}
          {t('kundali.planets.padaMissing')}
        </span>
        <ReasonText reason={reasonFor(planet, 'pada')} />
        <span className="visually-hidden"> — {t('kundali.planets.column.nakshatra')}</span>
      </td>
    );
  }

  return (
    <td data-state="value">
      {t('kundali.planets.nakshatraPada', { nakshatra: planet.nakshatra, pada: planet.pada })}
    </td>
  );
}

function DignityCell({ planet }: { planet: PlanetDetail }) {
  const { t } = useTranslation();
  const translator = useTranslator();
  const view = resolveCell(planet, 'dignity', planet.dignity);

  return (
    <Cell view={view} column={t('kundali.planets.column.dignity')}>
      {(dignity) => (
        // Strength is conveyed by the label itself, not by colour alone; the scale attribute is available to styling.
        <span data-dignity={dignity} data-dignity-step={dignityScale.indexOf(dignity) + 1}>
          {dignityLabel(translator, dignity)}
        </span>
      )}
    </Cell>
  );
}

/**
 * Why the combustion verdict is what it is: the distance from the Sun and the limit it was judged against. The Sun is
 * the reference and the nodes have no limit, which is said rather than left as an unexplained "Not combust".
 */
function CombustionBasis({ planet }: { planet: PlanetDetail }) {
  const { t } = useTranslation();
  if (planet.planet === 'sun') {
    return <span className={styles.reason}> — {t('kundali.planets.combustSun')}</span>;
  }
  if (planet.sunDistance === undefined) return null;
  const distance = planet.sunDistance.toFixed(1);
  return (
    <span className={styles.reason}>
      {' — '}
      {planet.combustionOrb === undefined
        ? t('kundali.planets.combustNoOrb', { distance })
        : t('kundali.planets.combustBasis', {
            distance,
            orb: planet.combustionOrb,
          })}
    </span>
  );
}

/**
 * Flags: retrograde and combust.
 *
 * These are two-state facts, and "not retrograde" is a real, computed answer — so false is shown as "Direct" rather
 * than an empty cell. When the engine did not say, the fact is unavailable with its reason, which is different from a
 * computed "no".
 */
function FlagCells({ planet }: { planet: PlanetDetail }) {
  const { t } = useTranslation();

  return (
    <>
      <Cell
        view={resolveCell(planet, 'retrograde', planet.retrograde)}
        column={t('kundali.planets.column.retrograde')}
      >
        {(retrograde) =>
          retrograde ? (
            <span className={styles.flag}>{t('kundali.planets.retrograde')}</span>
          ) : (
            <span className={styles.flagNeutral}>{t('kundali.planets.direct')}</span>
          )
        }
      </Cell>
      <Cell
        view={resolveCell(planet, 'combust', planet.combust)}
        column={t('kundali.planets.column.combust')}
      >
        {(combust) => (
          <>
            {combust ? (
              <span className={styles.flag}>{t('kundali.planets.combust')}</span>
            ) : (
              <span className={styles.flagNeutral}>{t('kundali.planets.notCombust')}</span>
            )}
            <CombustionBasis planet={planet} />
          </>
        )}
      </Cell>
    </>
  );
}

const isNode = (planet: PlanetDetail['planet']) => planet === 'rahu' || planet === 'ketu';

/**
 * The graha's relationship to the lord of the sign it occupies (natural, temporal and five-fold compound, BPHS 3.55-58)
 * and the grahas it is conjunct with. Older payloads without those facts fall back to the `relationships` codes.
 */
function RelationshipsCell({ planet }: { planet: PlanetDetail }) {
  const { t } = useTranslation();
  const translator = useTranslator();
  const hasNewFacts = planet.signLord !== undefined || planet.conjunctions !== undefined;

  if (hasNewFacts) {
    const lord = planet.signLord === undefined ? undefined : planetLabel(translator, planet.signLord);
    const relation = planet.signLordRelation;
    let lordLine: string | undefined;
    if (lord !== undefined) {
      if (planet.signLord === planet.planet) lordLine = t('kundali.planets.relation.ownSign');
      else if (relation)
        lordLine = t('kundali.planets.relation.toLord', {
          lord,
          compound: relationshipLabel(translator, relation.compound),
          natural: relationshipLabel(translator, relation.natural),
          temporal: relationshipLabel(translator, relation.temporal),
        });
      else if (isNode(planet.planet)) lordLine = t('kundali.planets.relation.node', { lord });
      else lordLine = t('kundali.planets.relation.lordOnly', { lord });
    }
    const conjunctions = planet.conjunctions;
    return (
      <td data-state="value">
        <ul className={styles.aspectList}>
          {lordLine !== undefined && <li className={styles.aspect}>{lordLine}</li>}
          {conjunctions !== undefined && (
            <li className={styles.aspect}>
              {conjunctions.length === 0
                ? t('kundali.planets.relation.alone')
                : t('kundali.planets.relation.conjunct', {
                    planets: conjunctions.map((other) => planetLabel(translator, other)).join(', '),
                  })}
            </li>
          )}
        </ul>
      </td>
    );
  }

  if (planet.relationships === undefined || planet.relationships.length === 0) {
    // An empty array and an absent array are different: [] means the engine computed the set and it is empty, which is
    // a real answer; undefined means it did not tell us.
    if (planet.relationships !== undefined) {
      return <td data-state="value">{t('kundali.planets.none')}</td>;
    }
    return (
      <Cell
        view={resolveCell(planet, 'relationships', undefined)}
        column={t('kundali.planets.column.relationships')}
      >
        {() => null}
      </Cell>
    );
  }

  return (
    <td data-state="value">
      <ul className={styles.chipList}>
        {planet.relationships.map((code) => (
          <li key={code} className={styles.chip}>
            {relationshipLabel(translator, code)}
          </li>
        ))}
      </ul>
    </td>
  );
}

/**
 * Whole-sign drishti: the signs (and houses) this graha aspects, the grahas sitting there, and the grahas aspecting it.
 * Every graha aspects its 7th sign, so a graha with nobody in that sign still shows the sign it aspects.
 */
function DrishtiCell({ planet }: { planet: PlanetDetail }) {
  const { t } = useTranslation();
  const translator = useTranslator();
  const names = (planets: readonly PlanetDetail['planet'][]) =>
    planets.length === 0
      ? t('kundali.planets.none')
      : planets.map((other) => planetLabel(translator, other)).join(', ');
  const signs = planet.aspectedSigns ?? [];
  const grahas = (planet.aspects ?? []).map((aspect) => aspect.to);

  return (
    <td data-state="value">
      <ul className={styles.aspectList}>
        <li className={styles.aspect}>
          {planet.aspectedHouses === undefined
            ? t('kundali.planets.drishti.signs', { signs: signs.join(', ') })
            : t('kundali.planets.drishti.signsHouses', {
                signs: signs.join(', '),
                houses: planet.aspectedHouses.join(', '),
              })}
        </li>
        {planet.aspects !== undefined && (
          <li className={styles.aspect}>{t('kundali.planets.drishti.grahas', { planets: names(grahas) })}</li>
        )}
        {planet.aspectedBy !== undefined && (
          <li className={styles.aspect}>
            {t('kundali.planets.drishti.aspectedBy', { planets: names(planet.aspectedBy) })}
          </li>
        )}
      </ul>
    </td>
  );
}

function AspectsCell({ planet }: { planet: PlanetDetail }) {
  const { t } = useTranslation();
  const translator = useTranslator();

  if (planet.aspects === undefined) {
    return (
      <Cell view={resolveCell(planet, 'aspects', undefined)} column={t('kundali.planets.column.aspects')}>
        {() => null}
      </Cell>
    );
  }

  if (planet.aspects.length === 0) {
    return <td data-state="value">{t('kundali.planets.noAspects')}</td>;
  }

  return (
    <td data-state="value">
      <ul className={styles.aspectList}>
        {planet.aspects.map((aspect) => (
          <li key={`${aspect.to}-${aspect.type}`} className={styles.aspect}>
            {aspect.orb === undefined
              ? t('kundali.planets.aspectNoOrb', {
                  to: planetLabel(translator, aspect.to),
                  type: aspectTypeLabel(translator, aspect.type),
                })
              : t('kundali.planets.aspect', {
                  to: planetLabel(translator, aspect.to),
                  type: aspectTypeLabel(translator, aspect.type),
                  orb: aspect.orb,
                })}
          </li>
        ))}
      </ul>
    </td>
  );
}

/**
 * One row of the planetary table.
 *
 * The row is always present for a planet the payload lists. Suppressing a planet because its data is incomplete would
 * make the chart look like it has fewer planets than it does, which reads as a fact.
 */
export function PlanetRow({ planet }: { planet: PlanetDetail }) {
  const { t } = useTranslation();
  const translator = useTranslator();

  return (
    <tr data-testid={`planet-row-${planet.planet}`}>
      <th scope="row" className={styles.rowHeader}>
        {planetLabel(translator, planet.planet)}
      </th>
      <PositionCells planet={planet} />
      <NakshatraCell planet={planet} />
      <Cell view={resolveCell(planet, 'house', planet.house)} column={t('kundali.planets.column.house')}>
        {(house) => t('kundali.planets.houseValue', { house })}
      </Cell>
      <DignityCell planet={planet} />
      <FlagCells planet={planet} />
      <RelationshipsCell planet={planet} />
      {planet.aspectedSigns === undefined ? <AspectsCell planet={planet} /> : <DrishtiCell planet={planet} />}
    </tr>
  );
}
