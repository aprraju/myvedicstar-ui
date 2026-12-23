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
 * Gives every body cell its column's name (`data-label`), so the stylesheet can show each row as label/value lines,
 * and restates the table roles: a table drawn with `display: block` loses them in some browsers.
 */
function labelTable(table: HTMLTableElement) {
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
 * Phones: the long tables below (basic details, Avakhada, KP, Jaimini, friendship…) read as stacked label/value rows
 * instead of a grid that scrolls sideways. The tables themselves are unchanged; tables added later (a section that
 * loads or opens) are labelled as they appear.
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
