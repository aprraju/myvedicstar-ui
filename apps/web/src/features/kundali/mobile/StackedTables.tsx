import { type ReactNode, useEffect, useRef } from 'react';

import styles from './KundaliMobile.module.css';

/** The column header text for each column of a table, colspans expanded. */
function columnLabels(table: HTMLTableElement): string[] {
  const head = table.tHead?.rows[table.tHead.rows.length - 1];
  if (!head) return [];
  return Array.from(head.cells).flatMap((cell) =>
    Array.from({ length: cell.colSpan }, () => cell.textContent?.trim() ?? ''),
  );
}

/**
 * How a table reads on a phone. A grid (three or more named columns: planets by varga, KP lords, cusps…) keeps its
 * columns and scrolls sideways with its first column pinned: stacked, it turns into one long label/value list per row
 * that is hard to compare. Everything else (label/value tables, two columns) stacks.
 */
function phoneTableKind(table: HTMLTableElement): 'grid' | 'stack' {
  return columnLabels(table).length >= 3 ? 'grid' : 'stack';
}

/**
 * Marks the table as a grid or a stack (`data-phone-table`). A stacked table's body cells get their column's name
 * (`data-label`), so the stylesheet can show each row as label/value lines, and the table roles are restated: a
 * table drawn with `display: block` loses them in some browsers.
 */
function labelTable(table: HTMLTableElement) {
  // A chart's house table is already drawn for a phone (ChartHousesTable).
  if (table.hasAttribute('data-chart-houses')) return;
  const kind = phoneTableKind(table);
  if (table.dataset.phoneTable !== kind) table.dataset.phoneTable = kind;
  if (kind === 'grid') return;
  const labels = columnLabels(table);
  table.setAttribute('role', 'table');
  for (const group of [table.tHead, ...Array.from(table.tBodies)]) group?.setAttribute('role', 'rowgroup');
  for (const row of Array.from(table.rows)) {
    row.setAttribute('role', 'row');
    let column = 0;
    for (const cell of Array.from(row.cells)) {
      const isHeader = cell.tagName === 'TH';
      const scope = cell.getAttribute('scope');
      cell.setAttribute('role', isHeader ? (scope === 'row' ? 'rowheader' : 'columnheader') : 'cell');
      const label = labels[column];
      if (!isHeader && label && cell.dataset.label !== label) cell.dataset.label = label;
      column += cell.colSpan;
    }
  }
}

/**
 * Phones: label/value tables below (basic details, Avakhada…) read as stacked label/value rows, and wide grids (planets
 * by varga, KP planets and cusps, Jaimini…) as compact tables that scroll sideways with the first column pinned. The
 * tables themselves are unchanged; tables added later (a section that loads or opens) are marked as they appear.
 */
export function StackedTables({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const root = ref.current;
    if (!root) return undefined;
    const label = () => root.querySelectorAll('table').forEach(labelTable);
    label();
    if (typeof MutationObserver === 'undefined') return undefined;
    const observer = new MutationObserver(label);
    observer.observe(root, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, []);
  return (
    <div ref={ref} className={styles.stacked}>
      {children}
    </div>
  );
}
