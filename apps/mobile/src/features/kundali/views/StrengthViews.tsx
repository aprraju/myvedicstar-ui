import {
  type AshtakavargaContributor,
  CLASSICAL_SHADBALA_COMPONENTS,
  completenessOf,
  type KundaliAshtakavarga,
  type KundaliBala,
  type ShadbalaEntry,
} from '@myvedicstar/contracts';
import {
  type AshtakavargaValues,
  bhinnaRows,
  sarvaRow,
  toValues,
} from '@myvedicstar/kundali-model/ashtakavarga-values';
import { layoutFor } from '@myvedicstar/kundali-model/chart-layout';
import type { Translator } from '@myvedicstar/localization';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Polygon } from 'react-native-svg';

import { AppText } from '../../../shared/components';
import { useTranslation } from '../../../shared/i18n';
import { useTheme, weight } from '../../../shared/theme';
import { useFormatters } from '../../../shared/useFormatters';
import { ChartText } from '../ChartView';
import {
  Badge,
  DataTable,
  ExpandRow,
  Facts,
  QuerySection,
  SubHeading,
  type TableRow,
  Withheld,
} from '../kit';
import { useAshtakavarga, useBala } from '../queries';

export function StrengthView({ profileId }: { profileId: string }) {
  const { t } = useTranslation();
  const query = useBala(profileId);
  return (
    <QuerySection
      tone="strength"
      title={t('kundali.bala.title')}
      intro={t('kundali.bala.intro')}
      query={query}
    >
      {(section) => (
        <>
          <Shadbala section={section} />
          <BhavaBala section={section} />
          {!section.complete && <AppText variant="secondary">{t('kundali.bala.sectionPartial')}</AppText>}
        </>
      )}
    </QuerySection>
  );
}

const componentLabel = (translator: Translator, component: string) =>
  translator.tDynamic(
    `kundali.bala.component.${component.toLowerCase()}`,
    undefined,
    translator.t('kundali.bala.componentUnknown'),
  );

/** Every component any row reports, the known ones first and in their classical order. */
function columnsOf(
  rows: readonly { components: Readonly<Record<string, unknown>> }[],
  known: readonly string[],
) {
  const seen = [...new Set(rows.flatMap((row) => Object.keys(row.components)))];
  return [...known.filter((name) => seen.includes(name)), ...seen.filter((name) => !known.includes(name))];
}

function Shadbala({ section }: { section: KundaliBala }) {
  const translator = useTranslation();
  const { t } = translator;
  const { decimal } = useFormatters();
  if (section.shadbala.length === 0) {
    return (
      <>
        <SubHeading>{t('kundali.bala.shadbalaTitle')}</SubHeading>
        <AppText>{t('kundali.bala.noPlanets')}</AppText>
      </>
    );
  }
  const max = Math.max(...section.shadbala.map((entry) => entry.total), 0);
  const columns = columnsOf(section.shadbala, CLASSICAL_SHADBALA_COMPONENTS);
  const names = (components: readonly string[]) =>
    components.map((component) => componentLabel(translator, component)).join(', ');
  const partial = (entry: ShadbalaEntry) => {
    const completeness = completenessOf(entry);
    return completeness.kind === 'partial'
      ? t('kundali.bala.partialTotal', { components: names(completeness.missing) })
      : undefined;
  };
  const cell = (entry: ShadbalaEntry, component: string) => {
    const state = entry.componentStates[component];
    if (state === 'placeholder') return t('kundali.bala.placeholderCell');
    if (state !== 'computed') return t('kundali.bala.withheldCell');
    return decimal(entry.components[component] ?? 0);
  };
  return (
    <>
      <SubHeading>{t('kundali.bala.shadbalaTitle')}</SubHeading>
      {section.shadbala.map((entry) => (
        <Bar
          key={entry.planet}
          label={entry.planet}
          value={entry.total}
          max={max}
          text={[
            t('kundali.bala.valueWithUnit', { value: decimal(entry.total), unit: section.unit }),
            entry.ratioToThreshold === undefined
              ? ''
              : t('kundali.bala.ratio', { ratio: decimal(entry.ratioToThreshold) }),
          ]
            .filter(Boolean)
            .join(' ')}
          notes={[
            partial(entry),
            entry.componentsExcludedFromTotal.length > 0
              ? t('kundali.bala.excludedFromTotal', { components: names(entry.componentsExcludedFromTotal) })
              : undefined,
          ]}
        />
      ))}
      <DataTable
        label={t('kundali.bala.shadbalaTableLabel')}
        columns={[
          t('kundali.bala.column.planet'),
          ...columns.map((component) => componentLabel(translator, component)),
          t('kundali.bala.column.total'),
        ]}
        rows={section.shadbala.map((entry) => ({
          key: entry.planet,
          head: entry.planet,
          cells: [
            ...columns.map((component) => cell(entry, component)),
            [
              t('kundali.bala.valueWithUnit', { value: decimal(entry.total), unit: section.unit }),
              partial(entry),
            ]
              .filter(Boolean)
              .join(' '),
          ],
        }))}
      />
      {section.shadbala.some((entry) => entry.componentParts !== undefined) && (
        <ExpandRow title={t('kundali.bala.breakdown.title')} detail={t('kundali.bala.breakdown.intro')}>
          <Breakdown planets={section.shadbala} />
        </ExpandRow>
      )}
    </>
  );
}

const VIRUPAS = 60;
const STHANA = ['uchcha', 'saptavargaja', 'ojayugma', 'kendradi', 'drekkana'];
const KALA = ['natonnata', 'paksha', 'tribhaga', 'abda', 'masa', 'vara', 'hora', 'ayana', 'yuddha'];

function Breakdown({ planets }: { planets: readonly ShadbalaEntry[] }) {
  const translator = useTranslation();
  const { t } = translator;
  const { decimal } = useFormatters();
  const withheld = t('kundali.bala.withheldCell');
  const number = (value: number | undefined) => (value === undefined ? '—' : decimal(value, 2));
  const row = (
    key: string,
    head: string,
    cell: (entry: ShadbalaEntry) => string,
    strong = false,
  ): TableRow => ({ key, head, strong, cells: planets.map(cell) });
  const part = (component: string, name: string) =>
    row(`${component}-${name}`, translator.tDynamic(`kundali.bala.part.${name}`, undefined, name), (entry) =>
      entry.componentsWithheld.includes(component) || entry.componentsWithheld.includes(name)
        ? withheld
        : number(entry.componentParts?.[component]?.find((candidate) => candidate.name === name)?.virupas),
    );
  const component = (name: string, total = false) => {
    const label = componentLabel(translator, name);
    return row(
      name,
      total ? t('kundali.bala.breakdown.componentTotal', { component: label }) : label,
      (entry) => {
        const value = entry.components[name];
        return value === undefined || entry.componentStates[name] !== 'computed'
          ? withheld
          : number(value * VIRUPAS);
      },
      true,
    );
  };
  return (
    <DataTable
      label={t('kundali.bala.breakdown.tableLabel')}
      columns={[t('kundali.bala.breakdown.measure'), ...planets.map((entry) => entry.planet)]}
      rows={[
        ...STHANA.map((name) => part('sthana', name)),
        component('sthana', true),
        component('dig'),
        ...KALA.map((name) => part('kala', name)),
        component('kala', true),
        component('chesta'),
        component('naisargika'),
        component('drik'),
        row('virupas', t('kundali.bala.breakdown.totalVirupas'), (e) => number(e.total * VIRUPAS), true),
        row('rupas', t('kundali.bala.breakdown.totalRupas'), (e) => number(e.total), true),
        row('required', t('kundali.bala.breakdown.required'), (e) => number(e.requiredRupas)),
        row('ratio', t('kundali.bala.breakdown.ratio'), (e) => number(e.ratioToThreshold)),
        row('rank', t('kundali.bala.breakdown.rank'), (e) => number(e.rank)),
        row('ishta', t('kundali.bala.breakdown.ishta'), (e) => number(e.ishtaPhala)),
        row('kashta', t('kundali.bala.breakdown.kashta'), (e) => number(e.kashtaPhala)),
      ]}
    />
  );
}

function BhavaBala({ section }: { section: KundaliBala }) {
  const translator = useTranslation();
  const { t } = translator;
  const { decimal } = useFormatters();
  const houses = section.bhavaBala;
  const columns = columnsOf(houses, ['adhipati', 'dig', 'drishti']);
  const ranked = houses.some((entry) => entry.rank !== undefined);
  const max = Math.max(...houses.map((entry) => entry.total), 0);
  return (
    <>
      <SubHeading>{t('kundali.bala.bhavaTitle')}</SubHeading>
      {houses.length === 0 ? (
        <AppText>{t('kundali.bala.noHouses')}</AppText>
      ) : (
        <>
          <DataTable
            label={t('kundali.bala.bhavaTableLabel')}
            columns={[
              t('kundali.bala.column.house'),
              ...columns.map((component) =>
                translator.tDynamic(
                  `kundali.bala.bhavaComponent.${component.toLowerCase()}`,
                  undefined,
                  t('kundali.bala.componentUnknown'),
                ),
              ),
              t('kundali.bala.column.total'),
              t('kundali.bala.column.totalVirupas'),
              ...(ranked ? [t('kundali.bala.column.rank')] : []),
            ]}
            rows={houses.map((entry) => ({
              key: String(entry.house),
              head: t('kundali.bala.house', { house: entry.house }),
              cells: [
                ...columns.map((component) => {
                  const value = entry.components[component];
                  return value === undefined ? '—' : decimal(value);
                }),
                t('kundali.bala.valueWithUnit', { value: decimal(entry.total), unit: section.unit }),
                decimal(entry.total * VIRUPAS, 2),
                ...(ranked ? [String(entry.rank ?? '—')] : []),
              ],
            }))}
          />
          {houses.map((entry) => (
            <Bar
              key={entry.house}
              label={t('kundali.bala.house', { house: entry.house })}
              value={entry.total}
              max={max}
              text={t('kundali.bala.valueWithUnit', { value: decimal(entry.total), unit: section.unit })}
            />
          ))}
        </>
      )}
    </>
  );
}

function Bar({
  label,
  value,
  max,
  text,
  notes = [],
}: {
  label: string;
  value: number;
  max: number;
  text: string;
  notes?: readonly (string | undefined)[];
}) {
  const theme = useTheme();
  const percent = Math.max(0, Math.min(100, (value / (max > 0 ? max : 1)) * 100));
  return (
    <View accessible style={styles.bar}>
      <View style={styles.barHead}>
        <AppText style={{ fontWeight: weight(theme.fontWeight.semibold) }}>{label}</AppText>
        <AppText variant="secondary">{text}</AppText>
      </View>
      <View style={[styles.track, { backgroundColor: theme.colors.surfaceSubtle }]}>
        <View style={[styles.fill, { width: `${percent}%`, backgroundColor: theme.colors.favorable }]} />
      </View>
      {notes.map(
        (note) =>
          note && (
            <AppText key={note} variant="secondary">
              {note}
            </AppText>
          ),
      )}
    </View>
  );
}

export function AshtakavargaView({ profileId }: { profileId: string }) {
  const { t } = useTranslation();
  const query = useAshtakavarga(profileId);
  return (
    <QuerySection
      tone="ashtakavarga"
      title={t('kundali.ashtakavarga.title')}
      intro={t('kundali.ashtakavarga.intro')}
      query={query}
      state={(section) => section}
    >
      {(section) => <Ashtakavarga section={section} />}
    </QuerySection>
  );
}

function Ashtakavarga({ section }: { section: KundaliAshtakavarga }) {
  const { t } = useTranslation();
  const values = toValues(section);
  if (values === null || !section.legend || !section.rulesVersion) {
    return <Withheld reason="rule-set-version-missing" />;
  }
  const signs = values.signs.map((sign) => t(`kundali.ashtakavarga.signAbbr.${sign}`));
  const total = t('kundali.ashtakavarga.totalHeader');
  const contributor = (name: AshtakavargaContributor) =>
    name === 'ascendant' ? t('kundali.ashtakavarga.ascendant') : t(`kundali.ashtakavarga.planet.${name}`);
  return (
    <>
      <Facts rows={[[t('kundali.ashtakavarga.grandTotal'), String(values.grandTotal)]]} />
      <SarvaChart values={values} />
      <DataTable
        label={t('kundali.ashtakavarga.tableCaption')}
        columns={[t('kundali.ashtakavarga.planetHeader'), ...signs, total]}
        rows={[
          ...bhinnaRows(values).map((row) => ({
            key: row.planet as string,
            head: t(`kundali.ashtakavarga.planet.${row.planet}`),
            cells: [...row.bindus, row.total].map(String),
          })),
          {
            key: 'sarva',
            head: t('kundali.ashtakavarga.sarva'),
            strong: true,
            cells: [...sarvaRow(values), values.grandTotal].map(String),
          },
        ]}
      />
      {values.weakSigns.length > 0 && (
        <AppText>
          {t('kundali.ashtakavarga.weakSigns', {
            signs: values.weakSigns.map((sign) => t(`kundali.ashtakavarga.sign.${sign}`)).join(', '),
          })}
        </AppText>
      )}
      {section.prastara && section.prastara.length > 0 && (
        <>
          <SubHeading>{t('kundali.ashtakavarga.prastaraTitle')}</SubHeading>
          <AppText variant="secondary">{t('kundali.ashtakavarga.prastaraIntro')}</AppText>
          {section.prastara.map((matrix) => {
            const planet = t(`kundali.ashtakavarga.planet.${matrix.planet}`);
            return (
              <ExpandRow
                key={matrix.planet}
                title={t('kundali.ashtakavarga.prastaraSummary', {
                  planet,
                  total: values.perPlanet[matrix.planet],
                })}
              >
                <DataTable
                  label={t('kundali.ashtakavarga.prastaraCaption', { planet })}
                  columns={[t('kundali.ashtakavarga.contributor'), ...signs]}
                  rows={[
                    ...matrix.contributors.map((row) => ({
                      key: row.contributor as string,
                      head: contributor(row.contributor),
                      cells: row.bindus.map((bindu) => (bindu === 1 ? '1' : '·')),
                    })),
                    {
                      key: 'bhinna',
                      head: t('kundali.ashtakavarga.bhinnaRow'),
                      strong: true,
                      cells: values.bhinna[matrix.planet].map(String),
                    },
                  ]}
                />
              </ExpandRow>
            );
          })}
        </>
      )}
    </>
  );
}

function SarvaChart({ values }: { values: AshtakavargaValues }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const judged = values.weakSigns.length > 0 || values.strongThresholdKnown;
  const colorsOf = (weak: boolean) =>
    !judged
      ? [theme.colors.surfaceSubtle, theme.colors.textPrimary]
      : weak
        ? [theme.colors.cautionSurface, theme.colors.caution]
        : [theme.colors.favorableSurface, theme.colors.favorable];
  return (
    <>
      <SubHeading>{t('kundali.ashtakavarga.sarvaChartCaption')}</SubHeading>
      {/* The table below holds the same totals for screen readers. */}
      <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={styles.chart}>
        <Svg width="100%" height="100%" viewBox="-0.5 -0.5 101 101">
          {layoutFor('south-indian').flatMap((cell) => {
            const sign = values.signs[cell.house - 1];
            const bindus = values.sarva[cell.house - 1];
            if (!sign || bindus === undefined) return [];
            const [fill = '', ink = ''] = colorsOf(values.weakSigns.includes(sign));
            return [
              <Polygon
                key={sign}
                points={cell.points}
                fill={theme.colors.surfaceElevated}
                stroke={theme.colors.primary}
                strokeWidth={0.5}
              />,
              <ChartText
                key={`${sign}-s`}
                x={cell.x}
                y={cell.y - 5}
                size={3.4}
                color={theme.colors.textSecondary}
              >
                {t(`kundali.ashtakavarga.signAbbr.${sign}`)}
              </ChartText>,
              <Circle
                key={`${sign}-c`}
                cx={cell.x}
                cy={cell.y + 2}
                r={5}
                fill={fill}
                stroke={ink}
                strokeWidth={0.3}
              />,
              <ChartText key={`${sign}-t`} x={cell.x} y={cell.y + 3.5} size={4} color={ink} bold>
                {String(bindus)}
              </ChartText>,
            ];
          })}
        </Svg>
      </View>
      {judged && (
        <View style={styles.legend}>
          <Badge tone="good">{t('kundali.ashtakavarga.strongBadge')}</Badge>
          <Badge tone="bad">{t('kundali.ashtakavarga.weakBadge')}</Badge>
        </View>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  bar: { gap: 4 },
  barHead: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', columnGap: 12 },
  track: { height: 8, borderRadius: 4, overflow: 'hidden' },
  fill: { height: 8, borderRadius: 4 },
  chart: { width: '100%', maxWidth: 520, aspectRatio: 1, alignSelf: 'center' },
  legend: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'center' },
});
