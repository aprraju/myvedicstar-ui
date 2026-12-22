import type { KpPlanet, KpPoint, KundaliKp } from '@myvedicstar/contracts';
import { useId } from 'react';

import { useTranslation } from '../../../shared/i18n/I18nProvider';
import { AssessmentSection, type SectionState } from '../assessment/AssessmentSection';
import { layoutFor } from '../charts/chartLayout';
import { dms, inSign } from './format';
import styles from './Kp.module.css';

function sectionState(section: KundaliKp): SectionState {
  if (section.availability === 'computed') return { availability: 'computed' };
  return { availability: section.availability, reason: section.reason ?? 'unknown' };
}

/**
 * The natal KP chart: the cusp (bhava) chart, the planets and cusps with their four lords, and the significators.
 * Every number is the server's; the page only formats it.
 */
export function KpSection({ section }: { section: KundaliKp }) {
  const { t } = useTranslation();
  const titleId = useId();

  return (
    <AssessmentSection
      state={sectionState(section)}
      titleId={titleId}
      title={t('kundali.kp.title')}
      intro={t('kundali.kp.intro')}
    >
      {() => (
        <>
          <p className={styles.conventions} data-testid="kp-conventions">
            {t('kundali.kp.conventions', {
              ayanamsa: section.ayanamsa,
              degrees: section.ayanamsaDegrees === undefined ? '' : dms(section.ayanamsaDegrees),
              houses: section.houseSystem,
              nodes: section.nodeConvention,
            })}
          </p>
          <KpCuspChart cusps={section.cusps ?? []} planets={section.planets ?? []} />
          <PointsTable kind="planets" points={section.planets ?? []} />
          <PointsTable kind="cusps" points={section.cusps ?? []} />
          <HouseSignificators section={section} />
          <PlanetSignificators section={section} />
        </>
      )}
    </AssessmentSection>
  );
}

function useLord() {
  const { t } = useTranslation();
  return {
    name: (planet: KpPlanet) => t(`kundali.kp.lord.${planet}`),
    abbr: (planet: KpPlanet) => t(`kundali.kp.lordAbbr.${planet}`),
  };
}

/**
 * North Indian bhava chart: house 1 is the top diamond and houses run anticlockwise. Each house shows its cusp (sign
 * and degree) and the planets in that Placidus bhava - unlike the Rashi chart, a house here is not a whole sign.
 */
function KpCuspChart({ cusps, planets }: { cusps: readonly KpPoint[]; planets: readonly KpPoint[] }) {
  const { t } = useTranslation();
  const lord = useLord();
  const titleId = useId();

  return (
    <section className={`${styles.block} ${styles.chart}`} aria-labelledby={titleId}>
      <h3 className={styles.blockTitle} id={titleId}>
        {t('kundali.kp.chartTitle')}
      </h3>
      <p className={styles.lede}>{t('kundali.kp.chartCaption')}</p>
      {/* Decorative: the cusp and planet tables below carry the same facts. */}
      <svg className={styles.svg} viewBox="0 0 100 100" aria-hidden="true" data-testid="kp-cusp-chart">
        <rect x="0" y="0" width="100" height="100" className={styles.frame} />
        {layoutFor('north-indian').map((cell) => {
          const cusp = cusps.find((point) => point.house === cell.house);
          const inHouse = planets.filter((point) => point.house === cell.house && point.planet);
          return (
            <g key={cell.house} data-house={cell.house}>
              <polygon points={cell.points} className={styles.cell} />
              <text x={cell.x} y={cell.y - 4} className={styles.houseNumber} textAnchor="middle">
                {cell.house}
              </text>
              {cusp && (
                <text x={cell.x} y={cell.y} className={styles.cuspText} textAnchor="middle">
                  {`${cusp.sign.slice(0, 3)} ${inSign(cusp.longitude)}`}
                </text>
              )}
              <text x={cell.x} y={cell.y + 4} className={styles.planetText} textAnchor="middle">
                {inHouse
                  .map((point) => `${lord.abbr(point.planet as KpPlanet)}${point.retrograde ? '℞' : ''}`)
                  .join(' ')}
              </text>
            </g>
          );
        })}
      </svg>
    </section>
  );
}

function PointsTable({ kind, points }: { kind: 'planets' | 'cusps'; points: readonly KpPoint[] }) {
  const { t } = useTranslation();
  const lord = useLord();
  const titleId = useId();
  const isPlanets = kind === 'planets';

  return (
    <div className={styles.block}>
      <h3 className={styles.blockTitle} id={titleId}>
        {isPlanets ? t('kundali.kp.planetsTitle') : t('kundali.kp.cuspsTitle')}
      </h3>
      <div className={styles.tableWrap} tabIndex={0} role="region" aria-labelledby={titleId}>
        <table className={styles.table} data-testid={`kp-${kind}`}>
          <thead>
            <tr>
              <th scope="col">{isPlanets ? t('kundali.kp.planet') : t('kundali.kp.cusp')}</th>
              <th scope="col">{t('kundali.kp.longitude')}</th>
              <th scope="col">{t('kundali.kp.sign')}</th>
              <th scope="col">{t('kundali.kp.nakshatra')}</th>
              {isPlanets && (
                <th scope="col">
                  <abbr title={t('kundali.kp.retrogradeLabel')}>{t('kundali.kp.retrograde')}</abbr>
                </th>
              )}
              {isPlanets && <th scope="col">{t('kundali.kp.house')}</th>}
              <th scope="col">{t('kundali.kp.signLord')}</th>
              <th scope="col">{t('kundali.kp.starLord')}</th>
              <th scope="col">{t('kundali.kp.subLord')}</th>
              <th scope="col">{t('kundali.kp.subSubLord')}</th>
            </tr>
          </thead>
          <tbody>
            {points.map((point) => (
              <tr key={point.planet ?? point.house}>
                <th scope="row">{point.planet ? lord.name(point.planet) : point.house}</th>
                <td className={styles.numeric}>{dms(point.longitude)}</td>
                <td>{`${point.sign} ${inSign(point.longitude)}`}</td>
                <td>{t('kundali.kp.nakshatraPada', { nakshatra: point.nakshatra, pada: point.pada })}</td>
                {isPlanets && <td>{point.retrograde ? t('kundali.kp.retrograde') : ''}</td>}
                {isPlanets && <td className={styles.numeric}>{point.house}</td>}
                <td>{lord.name(point.signLord)}</td>
                <td>{lord.name(point.starLord)}</td>
                <td>{lord.name(point.subLord)}</td>
                <td>{lord.name(point.subSubLord)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function LevelHeaders() {
  const { t } = useTranslation();
  return (
    <>
      <th scope="col">{t('kundali.kp.level1')}</th>
      <th scope="col">{t('kundali.kp.level2')}</th>
      <th scope="col">{t('kundali.kp.level3')}</th>
      <th scope="col">{t('kundali.kp.level4')}</th>
    </>
  );
}

function HouseSignificators({ section }: { section: KundaliKp }) {
  const { t } = useTranslation();
  const lord = useLord();
  const titleId = useId();
  return (
    <div className={styles.block}>
      <h3 className={styles.blockTitle} id={titleId}>
        {t('kundali.kp.houseSignificatorsTitle')}
      </h3>
      <p className={styles.lede}>{t('kundali.kp.houseSignificatorsIntro')}</p>
      <div className={styles.tableWrap} tabIndex={0} role="region" aria-labelledby={titleId}>
        <table className={styles.table} data-testid="kp-house-significators">
          <thead>
            <tr>
              <th scope="col">{t('kundali.kp.house')}</th>
              <LevelHeaders />
            </tr>
          </thead>
          <tbody>
            {(section.houseSignificators ?? []).map((row) => (
              <tr key={row.house}>
                <th scope="row">{row.house}</th>
                {row.levels.map((level, index) => (
                  <td key={index}>
                    {level.length === 0 ? t('kundali.kp.none') : level.map(lord.name).join(', ')}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function PlanetSignificators({ section }: { section: KundaliKp }) {
  const { t } = useTranslation();
  const lord = useLord();
  const titleId = useId();
  return (
    <div className={styles.block}>
      <h3 className={styles.blockTitle} id={titleId}>
        {t('kundali.kp.planetSignificatorsTitle')}
      </h3>
      <p className={styles.lede}>{t('kundali.kp.planetSignificatorsIntro')}</p>
      <div className={styles.tableWrap} tabIndex={0} role="region" aria-labelledby={titleId}>
        <table className={styles.table} data-testid="kp-planet-significators">
          <thead>
            <tr>
              <th scope="col">{t('kundali.kp.planet')}</th>
              <th scope="col">{t('kundali.kp.starLord')}</th>
              <LevelHeaders />
            </tr>
          </thead>
          <tbody>
            {(section.planetSignificators ?? []).map((row) => (
              <tr key={row.planet}>
                <th scope="row">{lord.name(row.planet)}</th>
                <td>{lord.name(row.starLord)}</td>
                {row.levels.map((level, index) => (
                  <td key={index} className={styles.numeric}>
                    {level.length === 0 ? t('kundali.kp.none') : level.join(', ')}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
