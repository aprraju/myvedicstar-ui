import type { KpPlanet, KpPoint, KundaliKp } from '@myvedicstar/contracts';
import { layoutFor } from '@myvedicstar/kundali-model/chart-layout';
import { dms, inSign } from '@myvedicstar/kundali-model/kp-format';
import { toAccountLocation, useAccountSettings } from '@myvedicstar/query-cache';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Polygon } from 'react-native-svg';

import { useAuth } from '../../../shared/auth';
import { AppText, Button } from '../../../shared/components';
import { useTranslation } from '../../../shared/i18n';
import { useServices } from '../../../shared/services';
import { useTheme } from '../../../shared/theme';
import { useFormatters } from '../../../shared/useFormatters';
import { useLocationState } from '../../location/LocationProvider';
import { ChartText } from '../ChartView';
import { DataTable, type Fact, Facts, QueryBody, QuerySection, SectionCard, SubHeading } from '../kit';
import { useKp, useRulingPlanets } from '../queries';

export function KpView({ profileId }: { profileId: string }) {
  const { t } = useTranslation();
  const query = useKp(profileId);
  return (
    <>
      <QuerySection
        tone="kp"
        title={t('kundali.kp.title')}
        intro={t('kundali.kp.intro')}
        query={query}
        state={(section) => section}
      >
        {(section) => (
          <>
            <CuspChart cusps={section.cusps ?? []} planets={section.planets ?? []} />
            <Points kind="planets" points={section.planets ?? []} />
            <Points kind="cusps" points={section.cusps ?? []} />
            <Significators section={section} />
          </>
        )}
      </QuerySection>
      <RulingPlanets />
    </>
  );
}

function CuspChart({ cusps, planets }: { cusps: readonly KpPoint[]; planets: readonly KpPoint[] }) {
  const { t } = useTranslation();
  const theme = useTheme();
  return (
    <>
      <SubHeading>{t('kundali.kp.chartTitle')}</SubHeading>
      {/* The tables below hold the same facts for screen readers. */}
      <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={styles.chart}>
        <Svg width="100%" height="100%" viewBox="-0.5 -0.5 101 101">
          {layoutFor('north-indian').map((cell) => (
            <Polygon
              key={cell.house}
              points={cell.points}
              fill={theme.colors.surfaceElevated}
              stroke={theme.colors.primary}
              strokeWidth={0.5}
            />
          ))}
          {layoutFor('north-indian').flatMap((cell) => {
            const cusp = cusps.find((point) => point.house === cell.house);
            const names = planets.flatMap((point) =>
              point.house === cell.house && point.planet
                ? [`${t(`kundali.kp.lordAbbr.${point.planet}`)}${point.retrograde ? '℞' : ''}`]
                : [],
            );
            return [
              <ChartText
                key={`${cell.house}-n`}
                x={cell.x}
                y={cell.y - 4}
                size={3}
                color={theme.colors.primary}
                bold
              >
                {String(cell.house)}
              </ChartText>,
              ...(cusp
                ? [
                    <ChartText
                      key={`${cell.house}-c`}
                      x={cell.x}
                      y={cell.y}
                      size={2.8}
                      color={theme.colors.textSecondary}
                    >
                      {`${cusp.sign.slice(0, 3)} ${inSign(cusp.longitude)}`}
                    </ChartText>,
                  ]
                : []),
              <ChartText
                key={`${cell.house}-p`}
                x={cell.x}
                y={cell.y + 4}
                size={3.2}
                color={theme.colors.textPrimary}
                bold
              >
                {names.join(' ')}
              </ChartText>,
            ];
          })}
        </Svg>
      </View>
    </>
  );
}

function useLord() {
  const { t } = useTranslation();
  return (planet: KpPlanet) => t(`kundali.kp.lord.${planet}`);
}

function Points({ kind, points }: { kind: 'planets' | 'cusps'; points: readonly KpPoint[] }) {
  const { t } = useTranslation();
  const lord = useLord();
  const isPlanets = kind === 'planets';
  const title = isPlanets ? t('kundali.kp.planetsTitle') : t('kundali.kp.cuspsTitle');
  return (
    <>
      <SubHeading>{title}</SubHeading>
      <DataTable
        label={title}
        columns={[
          isPlanets ? t('kundali.kp.planet') : t('kundali.kp.cusp'),
          t('kundali.kp.longitude'),
          ...(isPlanets ? [t('kundali.kp.house')] : []),
          t('kundali.kp.signLord'),
          t('kundali.kp.starLord'),
          t('kundali.kp.subLord'),
          t('kundali.kp.subSubLord'),
        ]}
        rows={points.map((point) => ({
          key: String(point.planet ?? point.house),
          head: point.planet
            ? lord(point.planet) + (point.retrograde ? ` ${t('kundali.kp.retrograde')}` : '')
            : String(point.house),
          cells: [
            `${point.sign} ${dms(point.longitude % 30)}`,
            ...(isPlanets ? [String(point.house)] : []),
            lord(point.signLord),
            lord(point.starLord),
            lord(point.subLord),
            lord(point.subSubLord),
          ],
        }))}
      />
    </>
  );
}

function Significators({ section }: { section: KundaliKp }) {
  const { t } = useTranslation();
  const lord = useLord();
  const levels = [
    t('kundali.kp.level1'),
    t('kundali.kp.level2'),
    t('kundali.kp.level3'),
    t('kundali.kp.level4'),
  ];
  const none = t('kundali.kp.none');
  return (
    <>
      <SubHeading>{t('kundali.kp.houseSignificatorsTitle')}</SubHeading>
      <AppText variant="secondary">{t('kundali.kp.houseSignificatorsIntro')}</AppText>
      <DataTable
        label={t('kundali.kp.houseSignificatorsTitle')}
        columns={[t('kundali.kp.house'), ...levels]}
        rows={(section.houseSignificators ?? []).map((row) => ({
          key: String(row.house),
          head: String(row.house),
          cells: row.levels.map((level) => level.map(lord).join(', ') || none),
        }))}
      />
      <SubHeading>{t('kundali.kp.planetSignificatorsTitle')}</SubHeading>
      <AppText variant="secondary">{t('kundali.kp.planetSignificatorsIntro')}</AppText>
      <DataTable
        label={t('kundali.kp.planetSignificatorsTitle')}
        columns={[t('kundali.kp.planet'), t('kundali.kp.starLord'), ...levels]}
        rows={(section.planetSignificators ?? []).map((row) => ({
          key: row.planet,
          head: lord(row.planet),
          cells: [lord(row.starLord), ...row.levels.map((level) => level.join(', ') || none)],
        }))}
      />
    </>
  );
}

/** Ruling planets now, at the account's default location, or the one chosen in the app. */
function RulingPlanets() {
  const { t } = useTranslation();
  const lord = useLord();
  const format = useFormatters();
  const { api } = useServices();
  const { user } = useAuth();
  const { query: settings } = useAccountSettings(api, user?.id);
  const { location: chosen, openSheet } = useLocationState();
  const [at, setAt] = useState(() => new Date().toISOString());
  const saved = settings.data?.defaultLocation;
  // The location chosen in the app starts as the account's default, and "Choose location" changes it.
  const location = chosen ?? (saved ? toAccountLocation(saved) : null);
  const query = useRulingPlanets(location, at);
  const lords = (point: KpPoint) =>
    [point.signLord, point.starLord, point.subLord].map((planet) => lord(planet)).join(' · ');
  const choose = <Button variant="secondary" label={t('kundali.kp.chooseLocation')} onPress={openSheet} />;
  return (
    <SectionCard tone="kp" title={t('kundali.kp.rulingTitle')}>
      {!location ? (
        <>
          <AppText>{t('kundali.kp.rulingNoLocation')}</AppText>
          {choose}
        </>
      ) : (
        <>
          <AppText variant="secondary">{t('kundali.kp.rulingIntro', { place: location.label })}</AppText>
          <QueryBody title={t('kundali.kp.rulingTitle')} query={query}>
            {(data) => (
              <>
                <AppText variant="secondary">
                  {t('kundali.kp.rulingAt', { time: format.dateTime(data.at, location.timeZone) })}
                </AppText>
                <Facts
                  rows={[
                    [t('kundali.kp.rulingList'), data.rulingPlanets.map(lord).join(', ')],
                    [
                      t('kundali.kp.rulingAscendant'),
                      data.ascendant ? lords(data.ascendant) : t('kundali.kp.rulingAscendantWithheld'),
                    ],
                    [t('kundali.kp.rulingMoon'), lords(data.moon)],
                    ...(data.dayLord ? [[t('kundali.kp.dayLord'), lord(data.dayLord)] as Fact] : []),
                  ]}
                />
              </>
            )}
          </QueryBody>
          <Button label={t('kundali.kp.update')} onPress={() => setAt(new Date().toISOString())} />
          {choose}
        </>
      )}
    </SectionCard>
  );
}

const styles = StyleSheet.create({
  chart: { width: '100%', maxWidth: 520, aspectRatio: 1, alignSelf: 'center' },
});
