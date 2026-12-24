import type { Dignity, KundaliPlanets, LagnaDetail, Planet, PlanetDetail } from '@myvedicstar/contracts';
import { dms } from '@myvedicstar/kundali-model/overview-format';
import { dignityLabel, planetLabel } from '@myvedicstar/kundali-model/planet-labels';
import { type ReactNode, useId, useState } from 'react';

import { useTranslation, useTranslator } from '../../../shared/i18n/I18nProvider';
import { AssessmentHost } from '../assessment/AssessmentHost';
import { usePlanets } from '../planets/usePlanets';
import { CardHead } from '../tone/CardHead';
import styles from './KundaliMobile.module.css';

/** Dignities worth a coloured chip on the card's first line; the milder ones are said in words on the second. */
const CHIP_DIGNITIES: ReadonlySet<Dignity> = new Set(['exalted', 'moolatrikona', 'own-sign', 'debilitated']);
const tone = (dignity: Dignity) => (dignity === 'debilitated' ? 'weak' : 'strong');

function Detail({ term, children }: { term: string; children: ReactNode }) {
  return (
    <div className={styles.detailRow}>
      <dt>{term}</dt>
      <dd>{children}</dd>
    </div>
  );
}

/**
 * One card: a header button (name, sign and degree, status chips; nakshatra and pada, house and relation) that opens
 * the details below it. Values are the server's; an absent one is said to be not available, never guessed.
 */
function Card({
  name,
  line1,
  chips,
  line2,
  details,
  testId,
}: {
  name: string;
  line1: string | undefined;
  chips: ReactNode;
  line2: string;
  details: ReactNode;
  testId: string;
}) {
  const [open, setOpen] = useState(false);
  const detailsId = useId();
  return (
    <li className={styles.planetCard} data-testid={testId}>
      <button
        type="button"
        className={styles.planetHeader}
        aria-expanded={open}
        aria-controls={detailsId}
        onClick={() => setOpen(!open)}
      >
        <span className={styles.planetLine1}>
          <span className={styles.planetName}>{name}</span>
          {line1 && <span className={styles.planetPosition}>{line1}</span>}
          {chips}
        </span>
        <span className={styles.planetLine2}>{line2}</span>
        <span className={styles.chevron} aria-hidden="true" data-open={open || undefined} />
      </button>
      <div id={detailsId} hidden={!open}>
        {open && <dl className={styles.planetDetails}>{details}</dl>}
      </div>
    </li>
  );
}

function PlanetCard({ row }: { row: PlanetDetail }) {
  const { t } = useTranslation();
  const translator = useTranslator();
  const na = t('kundali.dashboard.notAvailable');
  const names = (planets: readonly Planet[]) =>
    planets.length === 0
      ? t('kundali.dashboard.table.none')
      : planets.map((other) => planetLabel(translator, other)).join(', ');

  const position =
    row.sign === undefined
      ? undefined
      : row.degreeInSign === undefined
        ? row.sign
        : t('kundali.mobile.planets.degree', { sign: row.sign, degree: dms(row.degreeInSign) });

  const chips = (
    <>
      {row.retrograde && (
        <span className={styles.chip} data-tone="note">
          {t('kundali.dashboard.table.retrograde')}
        </span>
      )}
      {row.combust && (
        <span className={styles.chip} data-tone="weak">
          {t('kundali.dashboard.table.combust')}
        </span>
      )}
      {row.dignity !== undefined && CHIP_DIGNITIES.has(row.dignity) && (
        <span className={styles.chip} data-tone={tone(row.dignity)}>
          {dignityLabel(translator, row.dignity)}
        </span>
      )}
    </>
  );

  const line2 = [
    row.nakshatra === undefined
      ? undefined
      : row.pada === undefined
        ? row.nakshatra
        : t('kundali.mobile.planets.nakshatraPada', { nakshatra: row.nakshatra, pada: row.pada }),
    row.house === undefined ? undefined : t('kundali.mobile.planets.house', { house: row.house }),
    row.dignity === undefined || CHIP_DIGNITIES.has(row.dignity)
      ? undefined
      : dignityLabel(translator, row.dignity),
  ]
    .filter((part) => part !== undefined)
    .join(' · ');

  const details = (
    <>
      <Detail term={t('kundali.mobile.planets.nakshatraLord')}>
        {row.nakshatraLord === undefined ? na : planetLabel(translator, row.nakshatraLord)}
      </Detail>
      <Detail term={t('kundali.mobile.planets.signLord')}>
        {row.signLord === undefined ? na : planetLabel(translator, row.signLord)}
      </Detail>
      <Detail term={t('kundali.mobile.planets.lordships')}>
        {row.lordOfHouses === undefined
          ? na
          : row.lordOfHouses.length === 0
            ? t('kundali.dashboard.table.lordsNone')
            : row.lordOfHouses.join(', ')}
      </Detail>
      <Detail term={t('kundali.mobile.planets.aspects')}>
        {row.aspectedHouses === undefined
          ? na
          : row.aspectedHouses.length === 0
            ? t('kundali.dashboard.table.none')
            : row.aspectedHouses.join(', ')}
      </Detail>
      {row.aspects !== undefined && (
        <Detail term={t('kundali.mobile.planets.aspectsGrahas')}>
          {names(row.aspects.map((aspect) => aspect.to))}
        </Detail>
      )}
      <Detail term={t('kundali.mobile.planets.aspectedBy')}>
        {row.aspectedBy === undefined ? na : names(row.aspectedBy)}
      </Detail>
      {row.planet !== 'sun' && row.sunDistance !== undefined && (
        <Detail term={t('kundali.mobile.planets.distance')}>
          {t('kundali.mobile.planets.sunDistance', { distance: row.sunDistance.toFixed(1) })}
        </Detail>
      )}
    </>
  );

  return (
    <Card
      name={planetLabel(translator, row.planet)}
      line1={position ?? na}
      chips={chips}
      line2={line2}
      details={details}
      testId={`planet-card-${row.planet}`}
    />
  );
}

function AscendantCard({ lagna }: { lagna: LagnaDetail }) {
  const { t } = useTranslation();
  const translator = useTranslator();
  return (
    <Card
      name={t('kundali.mobile.planets.ascendant')}
      line1={t('kundali.mobile.planets.degree', { sign: lagna.sign, degree: dms(lagna.degreeInSign) })}
      chips={null}
      line2={[
        t('kundali.mobile.planets.nakshatraPada', { nakshatra: lagna.nakshatra, pada: lagna.pada }),
        t('kundali.mobile.planets.house', { house: 1 }),
      ].join(' · ')}
      details={
        <>
          <Detail term={t('kundali.mobile.planets.nakshatraLord')}>
            {planetLabel(translator, lagna.nakshatraLord)}
          </Detail>
          <Detail term={t('kundali.mobile.planets.signLord')}>
            {planetLabel(translator, lagna.signLord)}
          </Detail>
        </>
      }
      testId="planet-card-ascendant"
    />
  );
}

/** The planets as cards: the Ascendant first, then each graha in the server's order. */
function PlanetCardList({ planets }: { planets: KundaliPlanets }) {
  const { t } = useTranslation();
  return (
    <section className={styles.planets} aria-labelledby="kundali-planet-cards-heading">
      <CardHead id="kundali-planet-cards-heading" title={t('kundali.mobile.planets.title')} />
      <ul className={styles.planetList} data-testid="planet-cards">
        {planets.ascendant && <AscendantCard lagna={planets.ascendant} />}
        {planets.planets.map((row) => (
          <PlanetCard key={row.planet} row={row} />
        ))}
      </ul>
    </section>
  );
}

/** The Planets tab on a phone: the planets section read as cards instead of the twelve-column table. */
export function PlanetCards({ profileId }: { profileId: string }) {
  const { t } = useTranslation();
  const planets = usePlanets(profileId);
  return (
    <AssessmentHost
      title={t('kundali.mobile.planets.title')}
      status={planets.status}
      data={planets.section}
      errorKind={planets.errorKind}
      reload={planets.reload}
    >
      {(data) => <PlanetCardList planets={data} />}
    </AssessmentHost>
  );
}
