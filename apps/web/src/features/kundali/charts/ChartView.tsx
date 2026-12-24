import type { ChartHouse, ChartPrecision, ChartStyle } from '@myvedicstar/contracts';
import { type DivisionalChartResponse, isChartDrawable } from '@myvedicstar/contracts';
import { cellsWithHouses, housesFromLagna } from '@myvedicstar/kundali-model/chart-layout';
import { useId, useState } from 'react';

import { useWindowClass } from '../../../shared/hooks/useWindowClass';
import { useTranslation } from '../../../shared/i18n/I18nProvider';
import { ChartHouseDetail, ChartHousesTable } from './ChartHouseDetails';
import styles from './Charts.module.css';

/**
 * Renders one divisional chart, or refuses to.
 *
 * The refusal is structural: `isChartDrawable` is checked before any <svg> is created, so an unavailable chart cannot
 * produce an empty diamond that would read as a rendering bug. The unavailable state names the reason per chart.
 *
 * Below the drawing there is always a text equivalent - a table of the same placements - because a chart that is
 * readable only as an image is not accessible, and because screen-reader users need the same facts.
 */
/** Every reason the API can send, mapped to its catalog key. */
type ChartReason =
  | 'engine-unavailable'
  | 'birth-time-unknown'
  | 'birth-time-approximate'
  | 'not-implemented'
  | 'provisional-divisional';

const REASON_MESSAGE_KEYS: Record<ChartReason, `kundali.charts.reason.${ChartReason}`> = {
  'engine-unavailable': 'kundali.charts.reason.engine-unavailable',
  'birth-time-unknown': 'kundali.charts.reason.birth-time-unknown',
  'birth-time-approximate': 'kundali.charts.reason.birth-time-approximate',
  'not-implemented': 'kundali.charts.reason.not-implemented',
  'provisional-divisional': 'kundali.charts.reason.provisional-divisional',
};

/**
 * Narrows the contract's free-form reason to the ones we can explain.
 *
 * The wire type is `string`, so an unknown value is possible. Falling back to the generic reason keeps the UI honest:
 * better to say "not calculated" than to render a raw server code into the page.
 */
const asChartReason = (reason: string): ChartReason =>
  reason in REASON_MESSAGE_KEYS ? (reason as ChartReason) : 'engine-unavailable';

/** Motion and combustion of a graha, from the planets section, keyed by lower-case planet id (`sun`). */
export type ChartMarkers = Readonly<
  Record<string, { retrograde?: boolean | undefined; combust?: boolean | undefined } | undefined>
>;

export function ChartView({
  response,
  style,
  title,
  subtitle,
  compact = false,
  reference,
  markers,
  showDegrees = false,
  collapseTable = false,
}: {
  response: DivisionalChartResponse | undefined;
  style: ChartStyle;
  title: string;
  /** A line under the title, e.g. the life area a varga is read for. */
  subtitle?: string;
  /** Omit the per-chart placements table, when the page carries the same facts in a table of its own. */
  compact?: boolean;
  /**
   * Draws the chart from a reference sign other than the Lagna (e.g. the Moon for a Chandra chart): the caller passes
   * the response with that sign as `ascendantSign`, and this replaces the Lagna marker and caption so the reader is
   * never told the Moon's sign is the ascendant.
   */
  reference?: { marker: string; caption: string };
  /** When given, a retrograde or combust graha carries a marker beside its glyph. */
  markers?: ChartMarkers | undefined;
  /** Print each graha's degree within its sign as a superscript (meaningful for the Rashi chart). */
  showDegrees?: boolean;
  /** Fold the text-equivalent table behind a disclosure, for compact layouts. It stays in the DOM either way. */
  collapseTable?: boolean;
}) {
  const { t } = useTranslation();
  // Generated, not built from the title: a title with spaces would split into several ids in aria-labelledby.
  const headingId = useId();
  /*
   * Phones (< 600px), every chart alike: a tap on a house opens its details in the card under the drawing, and the
   * placements are a three-column table that wraps to the card's width. Pointer only: the drawing is hidden from
   * assistive tech, which reads the same facts from the table. Wider screens are unchanged.
   */
  const phone = useWindowClass() === 'compact';
  const [selected, setSelected] = useState<string | undefined>(undefined);
  const selectedSign = phone ? selected : undefined;

  if (!isChartDrawable(response) || !response) {
    const precision: ChartPrecision | undefined = response?.precision;
    return (
      <section className={styles.unavailable} aria-labelledby={headingId}>
        <h3 className={styles.unavailableTitle} id={headingId}>
          {title}
        </h3>
        <p className={styles.unavailableBody}>{t('kundali.charts.notDrawn')}</p>
        {precision?.status === 'unvalidated-reference' && (
          <p className={styles.caveat}>{t('kundali.charts.unvalidated')}</p>
        )}
        {precision?.reason && (
          // Explicit map, not a template literal: the translator takes a typed MessageKey, and building a key from a
          // string erases that safety. Listing them keeps a new reason a compile error rather than a blank paragraph.
          <p className={styles.reason}>{t(REASON_MESSAGE_KEYS[asChartReason(precision.reason)])}</p>
        )}
      </section>
    );
  }

  const cells = cellsWithHouses(style, response.houses, response.ascendantSign);
  const lagna = cells.find(({ isLagna }) => isLagna)?.house.sign;
  const table = phone ? (
    <ChartHousesTable
      houses={response.houses}
      ascendantSign={response.ascendantSign}
      title={title}
      showDegrees={showDegrees}
    />
  ) : (
    <PlacementsTable houses={response.houses} ascendantSign={response.ascendantSign} title={title} />
  );

  return (
    <section className={styles.chart} aria-labelledby={headingId}>
      <h3 className={styles.chartTitle} id={headingId}>
        {title}
      </h3>
      {subtitle && <p className={styles.chartSubtitle}>{subtitle}</p>}
      {response.precision.status === 'unvalidated-reference' && (
        <p className={styles.caveat}>{t('kundali.charts.unvalidated')}</p>
      )}
      {lagna && (
        <p className={styles.lagnaCaption} data-testid="chart-lagna">
          {reference ? reference.caption : t('kundali.charts.lagnaCaption', { sign: lagna })}
        </p>
      )}
      {/* Decorative: the table below carries the same information for assistive tech. */}
      <svg
        className={styles.svg}
        viewBox="0 0 100 100"
        role="img"
        aria-hidden="true"
        data-style={style}
        data-testid={`chart-svg-${style}`}
        data-selectable={phone ? 'true' : undefined}
        onClick={
          phone
            ? (event) => {
                const sign = (event.target as Element).closest('g[data-sign]')?.getAttribute('data-sign');
                if (sign) setSelected(sign === selected ? undefined : sign);
              }
            : undefined
        }
      >
        <rect x="0" y="0" width="100" height="100" className={styles.frame} />
        {cells.map(({ cell, house, isLagna }) => (
          <g key={cell.house} data-lagna={isLagna ? 'true' : undefined} data-sign={house.sign}>
            <polygon
              points={cell.points}
              className={isLagna ? `${styles.cell} ${styles.lagnaCell}` : styles.cell}
              data-selected={selectedSign !== undefined && house.sign === selectedSign ? 'true' : undefined}
            />
            {isLagna && (
              <text x={cell.x} y={cell.y - 4} className={styles.lagnaMarker} textAnchor="middle">
                {reference ? reference.marker : t('kundali.charts.lagnaMarker')}
              </text>
            )}
            <text x={cell.x} y={cell.y} className={styles.cellText} textAnchor="middle">
              {house.sign}
            </text>
            {glyphLines(house.placements).map((line, index) => (
              <text
                key={index}
                x={cell.x}
                y={cell.y + 4 + index * 3.4}
                className={styles.cellPlanets}
                textAnchor="middle"
              >
                {line.map((placement, position) => {
                  const marker = markers?.[placement.planet.toLowerCase()];
                  return (
                    <tspan key={placement.planet} data-planet={placement.planet}>
                      {position > 0 ? ' ' : ''}
                      {abbreviation(t, placement.planet)}
                      {showDegrees && (
                        <tspan className={styles.glyphDegree} dy="-1">
                          {Math.floor(placement.degree)}
                        </tspan>
                      )}
                      {marker?.retrograde && (
                        <tspan className={styles.glyphMarker} dy={showDegrees ? undefined : '-1'}>
                          {t('kundali.charts.retrogradeMark')}
                        </tspan>
                      )}
                      {marker?.combust && (
                        <tspan
                          className={styles.glyphMarker}
                          dy={showDegrees || marker.retrograde ? undefined : '-1'}
                        >
                          {t('kundali.charts.combustMark')}
                        </tspan>
                      )}
                      {/* Back to the baseline for the next glyph on this line. */}
                      {(showDegrees || marker?.retrograde || marker?.combust) && <tspan dy="1"></tspan>}
                    </tspan>
                  );
                })}
              </text>
            ))}
          </g>
        ))}
      </svg>
      {phone && (
        <div aria-live="polite" className={styles.houseDetailSlot}>
          {selectedSign === undefined ? (
            compact ? null : (
              <p className={styles.houseHint}>{t('kundali.mobile.chart.hint')}</p>
            )
          ) : (
            <ChartHouseDetail
              houses={response.houses}
              ascendantSign={response.ascendantSign}
              sign={selectedSign}
              showDegrees={showDegrees}
              onClose={() => setSelected(undefined)}
            />
          )}
        </div>
      )}
      {compact ? null : collapseTable ? (
        <details className={styles.tableDisclosure}>
          <summary>{t('kundali.charts.tableToggle', { chart: title })}</summary>
          {table}
        </details>
      ) : (
        table
      )}
    </section>
  );
}

/** Two grahas per line keeps a crowded house inside its cell in every style. */
function glyphLines<T>(placements: readonly T[]): T[][] {
  const lines: T[][] = [];
  for (let index = 0; index < placements.length; index += 2) lines.push(placements.slice(index, index + 2));
  return lines;
}

/** The short glyph for a graha (Su, Mo...). A name the catalog does not know is shown by its first two letters. */
function abbreviation(t: ReturnType<typeof useTranslation>['t'], planet: string): string {
  const id = planet.toLowerCase();
  return KNOWN_GLYPHS.has(id) ? t(`kundali.charts.abbr.${id as KnownGlyph}`) : planet.slice(0, 2);
}

const KNOWN_GLYPH_IDS = [
  'sun',
  'moon',
  'mars',
  'mercury',
  'jupiter',
  'venus',
  'saturn',
  'rahu',
  'ketu',
] as const;
type KnownGlyph = (typeof KNOWN_GLYPH_IDS)[number];
const KNOWN_GLYPHS: ReadonlySet<string> = new Set(KNOWN_GLYPH_IDS);

/** The accessible equivalent of the drawing: identical facts, no image required. */
function PlacementsTable({
  houses,
  ascendantSign,
  title,
}: {
  houses: readonly ChartHouse[];
  ascendantSign: string | undefined;
  title: string;
}) {
  const { t } = useTranslation();
  return (
    <table className={styles.table}>
      <caption className={styles.caption}>{t('kundali.charts.tableCaption', { chart: title })}</caption>
      <thead>
        <tr>
          <th scope="col">{t('kundali.charts.house')}</th>
          <th scope="col">{t('kundali.charts.sign')}</th>
          <th scope="col">{t('kundali.charts.placements')}</th>
        </tr>
      </thead>
      <tbody>
        {/* With a Lagna the rows run from it, so the row number is the bhava; without one they run from Aries. */}
        {housesFromLagna(houses, ascendantSign).map(({ house, bhava, number }) => (
          <tr key={house.sign} data-lagna={bhava === 1 ? 'true' : undefined}>
            <th scope="row">{bhava ?? number}</th>
            <td>{bhava === 1 ? `${house.sign} (${t('kundali.charts.lagna')})` : house.sign}</td>
            <td>
              {house.placements.length === 0
                ? t('kundali.charts.empty')
                : house.placements
                    .map((placement) =>
                      t('kundali.charts.placement', {
                        planet: placement.planet,
                        degree: placement.degree,
                      }),
                    )
                    .join('; ')}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
