import {
  type DivisionalChartResponse,
  divisionalChartValues,
  divisionalState,
  isChartDrawable,
  isChartProvisional,
  type KundaliBhavas,
  type KundaliVargas,
  shodashvargaValues,
} from '@myvedicstar/contracts';
import { chalitChart } from '@myvedicstar/kundali-model/chalit-chart';
import { chandraChart, degreeInSign } from '@myvedicstar/kundali-model/derived-charts';
import { signKey } from '@myvedicstar/kundali-model/signs';
import { useState } from 'react';

import { AppText, ChoiceChips } from '../../../shared/components';
import { useTranslation } from '../../../shared/i18n';
import { ChartView } from '../ChartView';
import { DataTable, ExpandRow, Grid, QueryBody, QuerySection, SectionCard, SubHeading } from '../kit';
import { useBhavas, useCapabilities, useChart, useVargas } from '../queries';

export function ChartsView({ profileId }: { profileId: string }) {
  const { t } = useTranslation();
  const vargas = useVargas(profileId);
  return (
    <>
      <QuerySection
        tone="charts"
        title={t('kundali.lagnaChandra.title')}
        intro={t('kundali.lagnaChandra.intro')}
        query={vargas}
      >
        {(section) => <LagnaChandra section={section} />}
      </QuerySection>
      <DivisionSection profileId={profileId} />
      <BhavasSection profileId={profileId} />
    </>
  );
}

function LagnaChandra({ section }: { section: KundaliVargas }) {
  const { t } = useTranslation();
  const rasi = section.vargas.find((varga) => varga.divisional === 'D1');
  return (
    <Grid>
      <ChartView response={rasi} title={t('kundali.lagnaChandra.lagnaTitle')} />
      <ChandraChart rasi={rasi} title={t('kundali.lagnaChandra.chandraTitle')} />
    </Grid>
  );
}

/** The rasi chart with houses counted from the Moon. */
export function ChandraChart({
  rasi,
  title,
  ...props
}: { rasi: DivisionalChartResponse | undefined; title: string } & Pick<
  React.ComponentProps<typeof ChartView>,
  'markers' | 'showDegrees'
>) {
  const { t } = useTranslation();
  const chandra = rasi ? chandraChart(rasi) : null;
  if (!chandra) return <AppText>{t('kundali.lagnaChandra.noMoon')}</AppText>;
  return (
    <ChartView
      {...props}
      response={chandra}
      title={title}
      reference={{
        marker: t('kundali.lagnaChandra.chandraMarker'),
        caption: t('kundali.lagnaChandra.chandraCaption', { sign: chandra.ascendantSign ?? '' }),
      }}
    />
  );
}

/** Any one divisional chart, picked from the list; the server's capabilities decide the order. */
function DivisionSection({ profileId }: { profileId: string }) {
  const { t } = useTranslation();
  const [label, setLabel] = useState<string>('D1');
  const capabilities = useCapabilities();
  const vargas = useVargas(profileId);
  const divisionsOf = (value: string) => Number(/^D(\d+)$/.exec(value)?.[1] ?? 1);
  const chart = useChart(profileId, divisionsOf(label));
  const find = (value: string) => vargas.data?.vargas.find((varga) => varga.divisional === value);
  const nameOf = (value: string) => {
    const varga = find(value);
    return varga === undefined || varga.method === value
      ? value
      : t('kundali.vargas.chartTitle', { varga: value, name: varga.method });
  };
  const optionLabel = (value: string) => {
    const varga = find(value);
    const lagna =
      varga && isChartDrawable(varga) && !isChartProvisional(varga) ? signKey(varga.ascendantSign) : null;
    return lagna ? `${nameOf(value)} · ${t(`kundali.ashtakavarga.sign.${lagna}`)}` : nameOf(value);
  };
  return (
    <SectionCard tone="charts" title={t('kundali.charts.title')}>
      <QueryBody title={t('kundali.charts.title')} query={capabilities}>
        {(data) => {
          const rank = { supported: 0, provisional: 1, absent: 2 } as const;
          const options = [...divisionalChartValues].sort(
            (a, b) =>
              rank[divisionalState(data, divisionsOf(a)).kind] -
              rank[divisionalState(data, divisionsOf(b)).kind],
          );
          return (
            <ExpandRow title={t('kundali.charts.pickerLegend')} detail={optionLabel(label)}>
              <ChoiceChips
                label={t('kundali.charts.pickerLegend')}
                value={label}
                options={options.map((value) => ({ value: value as string, label: optionLabel(value) }))}
                onChange={setLabel}
              />
            </ExpandRow>
          );
        }}
      </QueryBody>
      <QueryBody title={nameOf(label)} query={chart}>
        {(data) => <ChartView key={label} response={data} title={nameOf(label)} />}
      </QueryBody>
    </SectionCard>
  );
}

function BhavasSection({ profileId }: { profileId: string }) {
  const { t } = useTranslation();
  const query = useBhavas(profileId);
  return (
    <QuerySection
      tone="houses"
      title={t('kundali.bhavas.title')}
      intro={t('kundali.bhavas.intro')}
      query={query}
      state={(section) => section}
    >
      {(section) => <Bhavas section={section} />}
    </QuerySection>
  );
}

function Bhavas({ section }: { section: KundaliBhavas }) {
  const { t } = useTranslation();
  const chart = chalitChart(section);
  const { aspects } = section;
  return (
    <>
      <DataTable
        label={t('kundali.bhavas.tableCaption')}
        columns={[
          t('kundali.bhavas.bhava'),
          t('kundali.bhavas.start'),
          t('kundali.bhavas.mid'),
          t('kundali.bhavas.planets'),
        ]}
        rows={(section.bhavas ?? []).map((bhava) => ({
          key: String(bhava.number),
          head: String(bhava.number),
          cells: [
            `${bhava.startSign} ${degreeInSign(bhava.startLongitude)}`,
            `${bhava.midSign} ${degreeInSign(bhava.midLongitude)}`,
            bhava.planets.join(', ') || t('kundali.bhavas.empty'),
          ],
        }))}
      />
      {chart && (
        <ChartView
          response={chart}
          title={t('kundali.bhavas.chartTitle')}
          subtitle={t('kundali.bhavas.chartCaption')}
        />
      )}
      <SubHeading>{t('kundali.bhavas.aspectsTitle')}</SubHeading>
      {aspects ? (
        <>
          <AppText variant="secondary">{t('kundali.bhavas.aspectsIntro')}</AppText>
          <DataTable
            label={t('kundali.bhavas.aspectsCaption')}
            columns={[
              t('kundali.bhavas.planet'),
              ...Array.from({ length: 12 }, (_, index) => String(index + 1)),
            ]}
            rows={aspects.rows.map((row) => ({
              key: row.planet,
              head: row.planet,
              cells: row.virupas.map((value) => String(Math.round(value))),
            }))}
          />
          {aspects.rejected.length > 0 && (
            <AppText>
              {t('kundali.bhavas.aspectsRejectedRows', { planets: aspects.rejected.join(', ') })}
            </AppText>
          )}
          {aspects.unsupported.length > 0 && (
            <AppText>
              {t('kundali.bhavas.aspectsUnavailable', {
                planets: aspects.unsupported.map((gap) => gap.planet).join(', '),
              })}
            </AppText>
          )}
        </>
      ) : (
        <AppText>
          {section.aspectsRejected
            ? t('kundali.bhavas.aspectsRejected')
            : t('kundali.bhavas.aspectsWithheld')}
        </AppText>
      )}
    </>
  );
}

const GRAHAS = ['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn', 'Rahu', 'Ketu'];

export function DivisionalView({ profileId }: { profileId: string }) {
  const { t } = useTranslation();
  const query = useVargas(profileId);
  return (
    <QuerySection
      tone="charts"
      title={t('kundali.vargas.title')}
      intro={t('kundali.vargas.intro')}
      query={query}
    >
      {(section) => (
        <>
          <SubHeading>{t('kundali.vargas.tableTitle')}</SubHeading>
          <Shodashvarga vargas={section.vargas} />
          <SubHeading>{t('kundali.vargas.gridTitle')}</SubHeading>
          <Grid>
            {section.vargas.map((varga, index) => {
              const known = shodashvargaValues.find((value) => value === varga.divisional);
              const title =
                varga.method === varga.divisional
                  ? varga.divisional
                  : t('kundali.vargas.chartTitle', { varga: varga.divisional, name: varga.method });
              const area = known ? t(`kundali.vargas.area.${known}`) : undefined;
              // Sixteen drawings at once are slow on small phones, so all but the first open on demand.
              return (
                <ExpandRow key={varga.divisional} title={title} detail={area} defaultOpen={index === 0}>
                  <ChartView response={varga} title={title} compact />
                </ExpandRow>
              );
            })}
          </Grid>
        </>
      )}
    </QuerySection>
  );
}

function Shodashvarga({ vargas }: { vargas: readonly DivisionalChartResponse[] }) {
  const { t } = useTranslation();
  const signOf = (varga: DivisionalChartResponse, planet: string) =>
    varga.houses.flatMap((house) => house.placements).find((entry) => entry.planet === planet)?.sign;
  const cell = (varga: DivisionalChartResponse, sign: string | undefined) => {
    const key = isChartDrawable(varga) ? signKey(sign) : null;
    return key ? t(`kundali.ashtakavarga.signAbbr.${key}`) : t('kundali.vargas.withheld');
  };
  return (
    <DataTable
      label={t('kundali.vargas.tableCaption')}
      columns={[t('kundali.vargas.bodyHeader'), ...vargas.map((varga) => varga.divisional)]}
      rows={[
        {
          key: 'lagna',
          head: t('kundali.vargas.ascendant'),
          cells: vargas.map((varga) => cell(varga, varga.ascendantSign)),
        },
        ...GRAHAS.filter((planet) => vargas.some((varga) => signOf(varga, planet))).map((planet) => ({
          key: planet,
          head: planet,
          cells: vargas.map((varga) => cell(varga, signOf(varga, planet))),
        })),
      ]}
    />
  );
}
