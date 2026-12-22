import type { KundaliBala, ShadbalaEntry } from '@myvedicstar/contracts';

import { useTranslation, useTranslator } from '../../../shared/i18n/I18nProvider';
import { useFormatters } from '../../../shared/i18n/useFormatters';
import styles from './Bala.module.css';
import { componentLabel } from './StrengthBar';

/** Virupas per rupa. The engine's component values are rupas; its sub-parts are virupas. */
const VIRUPAS_PER_RUPA = 60;

/** Sub-parts shown under their component, in the classical order (BPHS 27). */
const STHANA_PARTS = ['uchcha', 'saptavargaja', 'ojayugma', 'kendradi', 'drekkana'] as const;
const KALA_PARTS = [
  'natonnata',
  'paksha',
  'tribhaga',
  'abda',
  'masa',
  'vara',
  'hora',
  'ayana',
  'yuddha',
] as const;

type Cell = { kind: 'value'; value: number } | { kind: 'withheld' } | { kind: 'none' };

/** A sub-part of a component, from the engine's breakdown. Absent sub-parts are withheld when the engine says so. */
function partCell(entry: ShadbalaEntry, component: string, part: string): Cell {
  if (entry.componentsWithheld.includes(component) || entry.componentsWithheld.includes(part)) {
    return { kind: 'withheld' };
  }
  const found = entry.componentParts?.[component]?.find((candidate) => candidate.name === part);
  return found ? { kind: 'value', value: found.virupas } : { kind: 'none' };
}

/** A whole component in virupas, or withheld. A placeholder is never printed as a number. */
function componentCell(entry: ShadbalaEntry, component: string): Cell {
  const value = entry.components[component];
  if (value === undefined || entry.componentStates[component] !== 'computed') return { kind: 'withheld' };
  return { kind: 'value', value: value * VIRUPAS_PER_RUPA };
}

function optionalCell(value: number | undefined): Cell {
  return value === undefined ? { kind: 'none' } : { kind: 'value', value };
}

/** True when the payload carries the breakdown at all (older payloads do not). */
export function hasBreakdown(section: KundaliBala): boolean {
  return section.shadbala.some((entry) => entry.componentParts !== undefined);
}

/**
 * The full Shadbala breakdown with planets as columns: every sub-part of Sthana and Kala, the other four components,
 * totals in virupas and rupas, the required minimum, ratio, relative rank, and Ishta / Kashta Phala.
 *
 * Every number is the engine's. The only arithmetic here is the unit conversion rupas x 60 = virupas, so a component
 * and its sub-parts appear in the same unit.
 */
export function ShadbalaBreakdown({ section }: { section: KundaliBala }) {
  const { t } = useTranslation();
  const translator = useTranslator();
  const { decimal } = useFormatters();
  const planets = section.shadbala;

  const partLabel = (part: string) => translator.tDynamic(`kundali.bala.part.${part}`, undefined, part);

  type Row = {
    key: string;
    label: string;
    cell: (entry: ShadbalaEntry) => Cell;
    strong?: boolean;
    sub?: boolean;
  };
  const rows: Row[] = [
    ...STHANA_PARTS.map((part) => ({
      key: `sthana-${part}`,
      label: partLabel(part),
      cell: (entry: ShadbalaEntry) => partCell(entry, 'sthana', part),
      sub: true,
    })),
    {
      key: 'sthana',
      label: t('kundali.bala.breakdown.componentTotal', { component: componentLabel(translator, 'sthana') }),
      cell: (entry) => componentCell(entry, 'sthana'),
      strong: true,
    },
    {
      key: 'dig',
      label: componentLabel(translator, 'dig'),
      cell: (entry) => componentCell(entry, 'dig'),
      strong: true,
    },
    ...KALA_PARTS.map((part) => ({
      key: `kala-${part}`,
      label: partLabel(part),
      cell: (entry: ShadbalaEntry) => partCell(entry, 'kala', part),
      sub: true,
    })),
    {
      key: 'kala',
      label: t('kundali.bala.breakdown.componentTotal', { component: componentLabel(translator, 'kala') }),
      cell: (entry) => componentCell(entry, 'kala'),
      strong: true,
    },
    ...(['chesta', 'naisargika', 'drik'] as const).map((component) => ({
      key: component,
      label: componentLabel(translator, component),
      cell: (entry: ShadbalaEntry) => componentCell(entry, component),
      strong: true,
    })),
    {
      key: 'total-virupas',
      label: t('kundali.bala.breakdown.totalVirupas'),
      cell: (entry) => ({ kind: 'value', value: entry.total * VIRUPAS_PER_RUPA }),
      strong: true,
    },
    {
      key: 'total-rupas',
      label: t('kundali.bala.breakdown.totalRupas'),
      cell: (entry) => ({ kind: 'value', value: entry.total }),
      strong: true,
    },
    {
      key: 'required',
      label: t('kundali.bala.breakdown.required'),
      cell: (entry) => optionalCell(entry.requiredRupas),
    },
    {
      key: 'ratio',
      label: t('kundali.bala.breakdown.ratio'),
      cell: (entry) => optionalCell(entry.ratioToThreshold),
    },
    { key: 'rank', label: t('kundali.bala.breakdown.rank'), cell: (entry) => optionalCell(entry.rank) },
    {
      key: 'ishta',
      label: t('kundali.bala.breakdown.ishta'),
      cell: (entry) => optionalCell(entry.ishtaPhala),
    },
    {
      key: 'kashta',
      label: t('kundali.bala.breakdown.kashta'),
      cell: (entry) => optionalCell(entry.kashtaPhala),
    },
  ];

  return (
    <section className={styles.subsection} aria-labelledby="kundali-shadbala-breakdown-heading">
      <h3 className={styles.subTitle} id="kundali-shadbala-breakdown-heading">
        {t('kundali.bala.breakdown.title')}
      </h3>
      <p className={styles.threshold}>{t('kundali.bala.breakdown.intro')}</p>
      <div
        className={styles.tableWrap}
        tabIndex={0}
        role="region"
        aria-label={t('kundali.bala.breakdown.tableLabel')}
      >
        <table className={styles.table} data-testid="shadbala-breakdown">
          <caption className="visually-hidden">{t('kundali.bala.breakdown.caption')}</caption>
          <thead>
            <tr>
              <th scope="col">{t('kundali.bala.breakdown.measure')}</th>
              {planets.map((entry) => (
                <th key={entry.planet} scope="col">
                  {entry.planet}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.key} className={row.strong ? styles.strongRow : undefined}>
                <th scope="row" className={row.sub ? styles.subRow : undefined}>
                  {row.label}
                </th>
                {planets.map((entry) => {
                  const cell = row.cell(entry);
                  return (
                    <td key={entry.planet} data-testid={`breakdown-${row.key}-${entry.planet}`}>
                      {cell.kind === 'value' ? (
                        decimal(cell.value, 2)
                      ) : cell.kind === 'withheld' ? (
                        <span className={styles.notMeasured}>{t('kundali.bala.withheldCell')}</span>
                      ) : (
                        '—'
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
