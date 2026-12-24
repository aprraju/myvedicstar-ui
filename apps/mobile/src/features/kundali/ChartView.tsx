import {
  type ChartHouse,
  type ChartPlacement,
  type DivisionalChartResponse,
  isChartDrawable,
  type Planet,
} from '@myvedicstar/contracts';
import { cellsWithHouses, type ChartCell, housesFromLagna } from '@myvedicstar/kundali-model/chart-layout';
import { planetLabel } from '@myvedicstar/kundali-model/planet-labels';
import { useRef, useState } from 'react';
import { type GestureResponderEvent, Pressable, StyleSheet, View } from 'react-native';
import Svg, { Polygon, Rect, Text as SvgText } from 'react-native-svg';

import { AppText, Button } from '../../shared/components';
import { useTranslation } from '../../shared/i18n';
import { useTheme, weight } from '../../shared/theme';
import { DataTable, ExpandRow, Lines, SubHeading } from './kit';
import { useChartStyle } from './queries';

const GLYPHS = ['sun', 'moon', 'mars', 'mercury', 'jupiter', 'venus', 'saturn', 'rahu', 'ketu'] as const;
const glyphOf = (planet: string) => GLYPHS.find((id) => id === planet.toLowerCase());

export type ChartMarkers = Readonly<
  Record<string, { retrograde?: boolean | undefined; combust?: boolean | undefined } | undefined>
>;

const superscript = (value: number) =>
  String(value).replace(/\d/g, (digit) => '⁰¹²³⁴⁵⁶⁷⁸⁹'[Number(digit)] ?? digit);

/** Ray casting: whether a point of the 0–100 chart lies in the cell. */
export function cellContains(cell: ChartCell, x: number, y: number): boolean {
  const points = cell.points.split(' ').map((pair) => pair.split(',').map(Number) as [number, number]);
  let inside = false;
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    const [xi, yi] = points[i] as [number, number];
    const [xj, yj] = points[j] as [number, number];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

/**
 * A Kundali chart in the style chosen in Settings. Tapping a house shows its sign and planets; the same facts are in
 * the table below, which is what screen readers use (the drawing is hidden from them).
 */
export function ChartView({
  response,
  title,
  subtitle,
  reference,
  markers,
  showDegrees = false,
  compact = false,
}: {
  response: DivisionalChartResponse | undefined;
  title: string;
  subtitle?: string | undefined;
  /** What houses are counted from when it is not the Lagna (the Moon). */
  reference?: { marker: string; caption: string } | undefined;
  markers?: ChartMarkers | undefined;
  showDegrees?: boolean;
  compact?: boolean;
}) {
  const { t, tDynamic } = useTranslation();
  const theme = useTheme();
  const style = useChartStyle();
  const size = useRef(0);
  const [selected, setSelected] = useState<string>();
  const nameOf = usePlacementName();

  if (!response || !isChartDrawable(response)) {
    const precision = response?.precision;
    return (
      <View style={styles.gap}>
        <SubHeading>{title}</SubHeading>
        <AppText>{t('kundali.charts.notDrawn')}</AppText>
        {precision?.status === 'unvalidated-reference' && (
          <AppText variant="secondary">{t('kundali.charts.unvalidated')}</AppText>
        )}
        {precision?.reason && (
          <AppText variant="secondary">
            {tDynamic(
              `kundali.charts.reason.${precision.reason}`,
              undefined,
              t('kundali.charts.reason.engine-unavailable'),
            )}
          </AppText>
        )}
      </View>
    );
  }

  const cells = cellsWithHouses(style, response.houses, response.ascendantSign);
  const lagna = cells.find(({ isLagna }) => isLagna)?.house.sign;
  const rows = housesFromLagna(response.houses, response.ascendantSign);
  const placementText = (placement: ChartPlacement) =>
    showDegrees
      ? t('kundali.charts.placement', { planet: nameOf(placement.planet), degree: placement.degree })
      : nameOf(placement.planet);
  const glyph = (placement: ChartPlacement) => {
    const id = glyphOf(placement.planet);
    const marker = markers?.[placement.planet.toLowerCase()];
    return [
      id ? t(`kundali.charts.abbr.${id}`) : placement.planet.slice(0, 2),
      showDegrees ? superscript(Math.floor(placement.degree)) : '',
      marker?.retrograde ? t('kundali.charts.retrogradeMark') : '',
      marker?.combust ? t('kundali.charts.combustMark') : '',
    ].join('');
  };
  const select = (event: GestureResponderEvent) => {
    if (size.current <= 0) return;
    const x = (event.nativeEvent.locationX / size.current) * 100;
    const y = (event.nativeEvent.locationY / size.current) * 100;
    const sign = cells.find(({ cell }) => cellContains(cell, x, y))?.house.sign;
    setSelected(sign === selected ? undefined : sign);
  };
  const chosen = rows.find(({ house }) => house.sign === selected);

  return (
    <View style={styles.gap}>
      <SubHeading>{title}</SubHeading>
      {subtitle !== undefined && <AppText variant="secondary">{subtitle}</AppText>}
      {response.precision.status === 'unvalidated-reference' && (
        <AppText variant="secondary">{t('kundali.charts.unvalidated')}</AppText>
      )}
      {lagna !== undefined && (
        <AppText variant="secondary">
          {reference ? reference.caption : t('kundali.charts.lagnaCaption', { sign: lagna })}
        </AppText>
      )}
      <Pressable
        testID={`chart-${response.divisional}`}
        accessible={false}
        importantForAccessibility="no-hide-descendants"
        accessibilityElementsHidden
        onLayout={(event) => {
          size.current = event.nativeEvent.layout.width;
        }}
        onPress={select}
        style={styles.chart}
      >
        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
          <Svg width="100%" height="100%" viewBox="-0.5 -0.5 101 101">
            <Rect x={0} y={0} width={100} height={100} fill={theme.colors.surfaceElevated} />
            {cells.map(({ cell, house, isLagna }) => (
              <Polygon
                key={cell.house}
                points={cell.points}
                fill={
                  house.sign === selected
                    ? theme.colors.infoSurface
                    : isLagna
                      ? theme.colors.auspiciousSurface
                      : 'transparent'
                }
                stroke={theme.colors.primary}
                strokeWidth={0.5}
              />
            ))}
            {cells.flatMap(({ cell, house, isLagna }) => [
              ...(isLagna
                ? [
                    <ChartText
                      key={`${cell.house}-asc`}
                      x={cell.x}
                      y={cell.y - 4}
                      size={3}
                      color={theme.colors.primary}
                      bold
                    >
                      {reference ? reference.marker : t('kundali.charts.lagnaMarker')}
                    </ChartText>,
                  ]
                : []),
              <ChartText
                key={`${cell.house}-sign`}
                x={cell.x}
                y={cell.y}
                size={2.8}
                color={theme.colors.textSecondary}
              >
                {house.sign}
              </ChartText>,
              ...pairs(house.placements).map((line, index) => (
                <ChartText
                  key={`${cell.house}-${index}`}
                  x={cell.x}
                  y={cell.y + 4 + index * 3.8}
                  size={3.6}
                  color={theme.colors.textPrimary}
                  bold
                >
                  {line.map(glyph).join(' ')}
                </ChartText>
              )),
            ])}
          </Svg>
        </View>
      </Pressable>
      {chosen ? (
        <View
          accessibilityLiveRegion="polite"
          style={[
            styles.detail,
            { backgroundColor: theme.colors.infoSurface, borderRadius: theme.radius.md },
          ]}
        >
          <View style={styles.detailHead}>
            <AppText style={[styles.flex, { fontWeight: weight(theme.fontWeight.bold) }]}>
              {t('kundali.mobile.chart.house', {
                house: chosen.bhava ?? chosen.number,
                sign: chosen.house.sign,
              })}
            </AppText>
            <Button
              variant="ghost"
              label={t('kundali.mobile.chart.close')}
              onPress={() => setSelected(undefined)}
            />
          </View>
          {chosen.house.placements.length === 0 ? (
            <AppText>{t('kundali.mobile.chart.noPlanets')}</AppText>
          ) : (
            <Lines
              items={chosen.house.placements.map((placement) => {
                const marker = markers?.[placement.planet.toLowerCase()];
                return [
                  placementText(placement),
                  marker?.retrograde ? t('kundali.dashboard.table.retrograde') : '',
                  marker?.combust ? t('kundali.dashboard.table.combust') : '',
                ]
                  .filter(Boolean)
                  .join(' · ');
              })}
            />
          )}
        </View>
      ) : (
        !compact && <AppText variant="secondary">{t('kundali.mobile.chart.hint')}</AppText>
      )}
      <ExpandRow title={t('kundali.charts.tableToggle', { chart: title })}>
        <HousesTable title={title} rows={rows} text={placementText} />
      </ExpandRow>
    </View>
  );
}

function HousesTable({
  title,
  rows,
  text,
}: {
  title: string;
  rows: readonly { house: ChartHouse; bhava: number | null; number: number }[];
  text: (placement: ChartPlacement) => string;
}) {
  const { t } = useTranslation();
  return (
    <DataTable
      label={t('kundali.charts.tableCaption', { chart: title })}
      columns={[t('kundali.charts.house'), t('kundali.charts.sign'), t('kundali.charts.placements')]}
      rows={rows.map(({ house, bhava, number }) => ({
        key: house.sign,
        head: String(bhava ?? number),
        cells: [
          bhava === 1 ? `${house.sign} (${t('kundali.charts.lagna')})` : house.sign,
          house.placements.length === 0 ? t('kundali.charts.empty') : house.placements.map(text).join(', '),
        ],
      }))}
    />
  );
}

export function ChartText({
  x,
  y,
  size,
  color,
  bold = false,
  children,
}: {
  x: number;
  y: number;
  size: number;
  color: string;
  bold?: boolean;
  children: string;
}) {
  return (
    <SvgText
      x={x}
      y={y}
      fontSize={size}
      fill={color}
      textAnchor="middle"
      fontWeight={bold ? 'bold' : 'normal'}
    >
      {children}
    </SvgText>
  );
}

function usePlacementName() {
  const translator = useTranslation();
  return (planet: string) => {
    const id = glyphOf(planet);
    return id ? planetLabel(translator, id as Planet) : planet;
  };
}

function pairs<T>(items: readonly T[]): T[][] {
  const lines: T[][] = [];
  for (let index = 0; index < items.length; index += 2) lines.push(items.slice(index, index + 2));
  return lines;
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  gap: { gap: 8 },
  chart: { width: '100%', maxWidth: 520, aspectRatio: 1, alignSelf: 'center' },
  detail: { padding: 12, gap: 6 },
  detailHead: { flexDirection: 'row', alignItems: 'center', gap: 8 },
});
