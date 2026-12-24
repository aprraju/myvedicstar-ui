import type { KpPlanet, KpPoint, KundaliKp } from '@myvedicstar/contracts';
import { layoutFor } from '@myvedicstar/kundali-model/chart-layout';
import { dms, inSign } from '@myvedicstar/kundali-model/kp-format';
import { signKey } from '@myvedicstar/kundali-model/signs';
import { useId } from 'react';

import { useTranslation } from '../../../shared/i18n/I18nProvider';
import { AssessmentSection, type SectionState } from '../assessment/AssessmentSection';
import { usePhoneLayout } from '../mobile/usePhoneLayout';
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

/**
 * Planets or cusps with their four lords. On a phone the table scrolls sideways, so it is kept narrow: short lord
 * headers, abbreviated signs, and a retrograde planet carries a small R beside its name instead of a column that is
 * empty for every direct planet.
 */
function PointsTable({ kind, points }: { kind: 'planets' | 'cusps'; points: readonly KpPoint[] }) {
  const { t } = useTranslation();
  const lord = useLord();
  const titleId = useId();
  const phone = usePhoneLayout();
  const isPlanets = kind === 'planets';
  const retroColumn = isPlanets && !phone;
  const signName = (sign: string) => {
    const key = phone ? signKey(sign) : null;
    return key ? t(`kundali.ashtakavarga.signAbbr.${key}`) : sign;
  };
  const retroLabel = t('kundali.kp.retrogradeLabel');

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
              {retroColumn && (
                <th scope="col">
                  <abbr title={retroLabel}>{t('kundali.kp.retrograde')}</abbr>
                </th>
              )}
              {isPlanets && <th scope="col">{t('kundali.kp.house')}</th>}
              <LordHeader full="kundali.kp.signLord" short="kundali.kp.signLordShort" phone={phone} />
              <LordHeader full="kundali.kp.starLord" short="kundali.kp.starLordShort" phone={phone} />
              <LordHeader full="kundali.kp.subLord" short="kundali.kp.subLordShort" phone={phone} />
              <LordHeader full="kundali.kp.subSubLord" short="kundali.kp.subSubLordShort" phone={phone} />
            </tr>
          </thead>
          <tbody>
            {points.map((point) => (
              <tr key={point.planet ?? point.house}>
                <th scope="row">
                  {point.planet ? lord.name(point.planet) : point.house}
                  {!retroColumn && point.retrograde && (
                    <abbr className={styles.retro} title={retroLabel} data-testid="kp-retrograde">
                      {t('kundali.kp.retrograde')}
                    </abbr>
                  )}
                </th>
                <td className={styles.numeric}>{`${signName(point.sign)} ${dms(point.longitude % 30)}`}</td>
                {retroColumn && <td>{point.retrograde ? t('kundali.kp.retrograde') : ''}</td>}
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

/** A lord column header: the full name on wider screens, one short word on a phone (the full name as its title). */
function LordHeader({
  full,
  short,
  phone,
}: {
  full: 'kundali.kp.signLord' | 'kundali.kp.starLord' | 'kundali.kp.subLord' | 'kundali.kp.subSubLord';
  short:
    | 'kundali.kp.signLordShort'
    | 'kundali.kp.starLordShort'
    | 'kundali.kp.subLordShort'
    | 'kundali.kp.subSubLordShort';
  phone: boolean;
}) {
  const { t } = useTranslation();
  return <th scope="col">{phone ? <abbr title={t(full)}>{t(short)}</abbr> : t(full)}</th>;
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
