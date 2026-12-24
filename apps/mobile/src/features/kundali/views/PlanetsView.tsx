import type { KundaliPlanets, PlanetDetail } from '@myvedicstar/contracts';
import { lordName } from '@myvedicstar/kundali-model/lords';
import { dms } from '@myvedicstar/kundali-model/overview-format';
import { reasonFor } from '@myvedicstar/kundali-model/planet-cells';
import {
  aspectTypeLabel,
  dignityLabel,
  planetLabel,
  relationshipLabel,
} from '@myvedicstar/kundali-model/planet-labels';
import { reasonKey } from '@myvedicstar/kundali-model/reason-text';
import type { Translator } from '@myvedicstar/localization';
import { View } from 'react-native';

import { AppText } from '../../../shared/components';
import { useTranslation } from '../../../shared/i18n';
import { Badge, type BadgeTone, ExpandRow, Facts, Lines, QuerySection, SubHeading } from '../kit';
import { usePlanets } from '../queries';
import { AvasthasSection, FriendshipSection } from './DetailsViews';

export function PlanetsView({ profileId }: { profileId: string }) {
  return (
    <>
      <PlanetsSection profileId={profileId} />
      <FriendshipSection profileId={profileId} />
      <AvasthasSection profileId={profileId} />
    </>
  );
}

export function PlanetsSection({ profileId }: { profileId: string }) {
  const { t } = useTranslation();
  const query = usePlanets(profileId);
  return (
    <QuerySection
      tone="planets"
      title={t('kundali.planets.title')}
      intro={t('kundali.planets.subtitle')}
      query={query}
    >
      {(section) =>
        section.planets.length === 0 ? (
          <AppText>{`${t('kundali.planets.noneEmpty')} — ${t(reasonKey('engine-unavailable'))}`}</AppText>
        ) : (
          <>
            {section.ascendant && <LagnaItem lagna={section.ascendant} />}
            {section.planets.map((planet) => (
              <PlanetItem key={planet.planet} planet={planet} all={section.planets} />
            ))}
            <AppText variant="secondary">
              {t('kundali.dashboard.table.legend', { houseSystem: section.houseSystem })}
            </AppText>
          </>
        )
      }
    </QuerySection>
  );
}

const DIGNITY_TONE: Partial<Record<string, BadgeTone>> = {
  exalted: 'good',
  moolatrikona: 'good',
  'own-sign': 'good',
  friendly: 'good',
  enemy: 'bad',
  debilitated: 'bad',
};

function LagnaItem({ lagna }: { lagna: NonNullable<KundaliPlanets['ascendant']> }) {
  const translator = useTranslation();
  const { t } = translator;
  return (
    <ExpandRow
      title={t('kundali.dashboard.table.ascendant')}
      detail={`${lagna.sign} · ${dms(lagna.degreeInSign)}`}
    >
      <Facts
        rows={[
          [
            t('kundali.dashboard.table.nakshatra'),
            t('kundali.planets.nakshatraPada', { nakshatra: lagna.nakshatra, pada: lagna.pada }),
          ],
          [t('kundali.dashboard.table.nakshatraLord'), lordName(translator, lagna.nakshatraLord)],
          [t('kundali.dashboard.table.signLord'), lordName(translator, lagna.signLord)],
          [t('kundali.dashboard.table.house'), '1'],
        ]}
      />
    </ExpandRow>
  );
}

/** One planet: the everyday facts on the row, everything else when it is opened. */
function PlanetItem({ planet, all }: { planet: PlanetDetail; all: readonly PlanetDetail[] }) {
  const translator = useTranslation();
  const { t } = translator;
  const missing = (path: string) =>
    `${t('kundali.overview.unavailable')} — ${t(reasonKey(reasonFor(planet, path)))}`;
  const value = <T,>(path: string, fact: T | undefined, text: (value: T) => string) =>
    fact === undefined ? missing(path) : text(fact);

  const place = [
    planet.sign,
    planet.degreeInSign === undefined ? undefined : dms(planet.degreeInSign),
    planet.house === undefined ? undefined : t('kundali.planets.houseValue', { house: planet.house }),
  ];
  return (
    <ExpandRow
      title={planetLabel(translator, planet.planet)}
      detail={place.filter(Boolean).join(' · ')}
      badge={
        <>
          {planet.dignity !== undefined && (
            <Badge tone={DIGNITY_TONE[planet.dignity] ?? 'neutral'}>
              {dignityLabel(translator, planet.dignity)}
            </Badge>
          )}
          {planet.retrograde && <Badge tone="note">{t('kundali.planets.retrograde')}</Badge>}
          {planet.combust && <Badge tone="note">{t('kundali.planets.combust')}</Badge>}
        </>
      }
    >
      <Facts
        rows={[
          [t('kundali.planets.column.sign'), value('sign', planet.sign, String)],
          [t('kundali.planets.column.degree'), value('degreeInSign', planet.degreeInSign, dms)],
          [
            t('kundali.planets.column.nakshatra'),
            value('nakshatra', planet.nakshatra, (nakshatra) =>
              planet.pada === undefined
                ? `${nakshatra} — ${t('kundali.planets.padaMissing')} — ${t(reasonKey(reasonFor(planet, 'pada')))}`
                : t('kundali.planets.nakshatraPada', { nakshatra, pada: planet.pada }),
            ),
          ],
          [t('kundali.dashboard.table.nakshatraLord'), lordName(translator, planet.nakshatraLord)],
          [t('kundali.dashboard.table.signLord'), lordName(translator, planet.signLord)],
          [
            t('kundali.dashboard.table.lordOf'),
            planet.lordOfHouses?.length === 0
              ? t('kundali.dashboard.table.lordsNone')
              : planet.lordOfHouses?.join(', '),
          ],
          [
            t('kundali.planets.column.house'),
            value('house', planet.house, (house) => t('kundali.planets.houseValue', { house })),
          ],
          [
            t('kundali.planets.column.dignity'),
            value('dignity', planet.dignity, (dignity) => dignityLabel(translator, dignity)),
          ],
          [
            t('kundali.planets.column.retrograde'),
            value('retrograde', planet.retrograde, (retrograde) =>
              retrograde ? t('kundali.planets.retrograde') : t('kundali.planets.direct'),
            ),
          ],
          [
            t('kundali.planets.column.combust'),
            value('combust', planet.combust, (combust) =>
              [
                combust ? t('kundali.planets.combust') : t('kundali.planets.notCombust'),
                combustionBasis(translator, planet),
              ]
                .filter(Boolean)
                .join(' — '),
            ),
          ],
        ]}
      />
      <FactList title={t('kundali.planets.column.relationships')} items={relationships(translator, planet)}>
        {missing('relationships')}
      </FactList>
      <FactList title={t('kundali.planets.column.aspects')} items={aspects(translator, planet, all)}>
        {missing('aspects')}
      </FactList>
    </ExpandRow>
  );
}

function FactList({
  title,
  items,
  children,
}: {
  title: string;
  items: string[] | undefined;
  /** Shown when the facts are not available. */
  children: string;
}) {
  return (
    <View style={{ gap: 4 }}>
      <SubHeading>{title}</SubHeading>
      {items === undefined ? <AppText variant="secondary">{children}</AppText> : <Lines items={items} />}
    </View>
  );
}

function combustionBasis({ t }: Translator, planet: PlanetDetail): string | undefined {
  if (planet.planet === 'sun') return t('kundali.planets.combustSun');
  if (planet.sunDistance === undefined) return undefined;
  const distance = planet.sunDistance.toFixed(1);
  return planet.combustionOrb === undefined
    ? t('kundali.planets.combustNoOrb', { distance })
    : t('kundali.planets.combustBasis', { distance, orb: planet.combustionOrb });
}

function relationships(translator: Translator, planet: PlanetDetail): string[] | undefined {
  const { t } = translator;
  if (planet.signLord === undefined && planet.conjunctions === undefined) {
    if (planet.relationships === undefined) return undefined;
    return planet.relationships.length === 0
      ? [t('kundali.planets.none')]
      : planet.relationships.map((code) => relationshipLabel(translator, code));
  }
  const lines: string[] = [];
  if (planet.signLord !== undefined) {
    const lord = planetLabel(translator, planet.signLord);
    const relation = planet.signLordRelation;
    if (planet.signLord === planet.planet) lines.push(t('kundali.planets.relation.ownSign'));
    else if (relation)
      lines.push(
        t('kundali.planets.relation.toLord', {
          lord,
          compound: relationshipLabel(translator, relation.compound),
          natural: relationshipLabel(translator, relation.natural),
          temporal: relationshipLabel(translator, relation.temporal),
        }),
      );
    else if (planet.planet === 'rahu' || planet.planet === 'ketu')
      lines.push(t('kundali.planets.relation.node', { lord }));
    else lines.push(t('kundali.planets.relation.lordOnly', { lord }));
  }
  if (planet.conjunctions !== undefined) {
    lines.push(
      planet.conjunctions.length === 0
        ? t('kundali.planets.relation.alone')
        : t('kundali.planets.relation.conjunct', {
            planets: planet.conjunctions.map((other) => planetLabel(translator, other)).join(', '),
          }),
    );
  }
  return lines;
}

function aspects(
  translator: Translator,
  planet: PlanetDetail,
  all: readonly PlanetDetail[],
): string[] | undefined {
  const { t } = translator;
  const names = (planets: readonly PlanetDetail['planet'][]) =>
    planets.length === 0
      ? t('kundali.planets.none')
      : planets.map((other) => planetLabel(translator, other)).join(', ');
  // Without the server's own list, whoever fully aspects this planet in the other rows.
  const by =
    planet.aspectedBy ??
    (all.some((other) => other.aspects !== undefined)
      ? all
          .filter((other) =>
            other.aspects?.some((aspect) => aspect.to === planet.planet && aspect.type === 'full'),
          )
          .map((other) => other.planet)
      : undefined);
  const aspectedBy =
    by === undefined ? [] : [t('kundali.planets.drishti.aspectedBy', { planets: names(by) })];
  if (planet.aspectedSigns !== undefined) {
    const signs = planet.aspectedSigns.join(', ');
    return [
      planet.aspectedHouses === undefined
        ? t('kundali.planets.drishti.signs', { signs })
        : t('kundali.planets.drishti.signsHouses', { signs, houses: planet.aspectedHouses.join(', ') }),
      ...(planet.aspects === undefined
        ? []
        : [
            t('kundali.planets.drishti.grahas', {
              planets: names(planet.aspects.map((aspect) => aspect.to)),
            }),
          ]),
      ...aspectedBy,
    ];
  }
  if (planet.aspects === undefined) return undefined;
  if (planet.aspects.length === 0) return [t('kundali.planets.noAspects'), ...aspectedBy];
  const given = planet.aspects.map((aspect) => {
    const params = { to: planetLabel(translator, aspect.to), type: aspectTypeLabel(translator, aspect.type) };
    return aspect.orb === undefined
      ? t('kundali.planets.aspectNoOrb', params)
      : t('kundali.planets.aspect', { ...params, orb: aspect.orb });
  });
  return [...given, ...aspectedBy];
}
