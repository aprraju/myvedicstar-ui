import Ionicons from '@expo/vector-icons/Ionicons';
import { isApiError } from '@myvedicstar/api-client';
import type { UseQueryResult } from '@tanstack/react-query';
import { type ReactNode, useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';

import { AppText, Button, Notice } from '../../shared/components';
import { useTranslation } from '../../shared/i18n';
import { useTheme, weight } from '../../shared/theme';
import { type Tone, toneStyle } from './tones';

/** A Kundali section: a card with a tinted header that folds and unfolds its content. */
export function SectionCard({
  tone,
  title,
  intro,
  folded = false,
  children,
}: {
  tone: Tone;
  title: string;
  intro?: string | undefined;
  /** Starts closed: long secondary sections, so the page opens on what matters. */
  folded?: boolean;
  children: ReactNode;
}) {
  const theme = useTheme();
  const { color, band, icon } = toneStyle(theme, tone);
  const [open, setOpen] = useState(!folded);
  return (
    <View
      style={[
        styles.section,
        {
          backgroundColor: theme.colors.surface,
          borderColor: theme.colors.border,
          borderRadius: theme.radius.md,
        },
      ]}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        accessibilityLabel={title}
        onPress={() => setOpen(!open)}
        style={[styles.sectionHead, { backgroundColor: band, minHeight: theme.touchTarget.minimum }]}
      >
        <Ionicons name={icon} size={22} color={color} />
        <AppText style={[styles.flex, { color, fontSize: theme.fontSize.lg, fontWeight: weight(700) }]}>
          {title}
        </AppText>
        <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={18} color={color} />
      </Pressable>
      {open && (
        <View style={styles.sectionBody}>
          {intro !== undefined && intro !== '' && <AppText variant="secondary">{intro}</AppText>}
          {children}
        </View>
      )}
    </View>
  );
}

export interface Unavailable {
  availability: string;
  reason?: string | undefined;
}

/**
 * One section read from the API: its card, and loading, failure (with retry), withheld (with the reason) and ready
 * states. `state` is given for payloads that can say "not computed".
 */
export function QuerySection<T>({
  tone,
  title,
  intro,
  folded,
  query,
  state,
  children,
}: {
  tone: Tone;
  title: string;
  intro?: string | ((data: T) => string);
  folded?: boolean;
  query: Pick<UseQueryResult<T>, 'data' | 'isError' | 'error' | 'refetch'>;
  state?: (data: T) => Unavailable;
  children: (data: T) => ReactNode;
}) {
  const { data } = query;
  return (
    <SectionCard
      tone={tone}
      title={title}
      intro={typeof intro === 'function' ? (data === undefined ? undefined : intro(data)) : intro}
      {...(folded === undefined ? {} : { folded })}
    >
      <QueryBody title={title} query={query}>
        {(value) => {
          const status = state?.(value);
          return status && status.availability !== 'computed' ? (
            <Withheld reason={status.reason ?? 'unknown'} />
          ) : (
            children(value)
          );
        }}
      </QueryBody>
    </SectionCard>
  );
}

/** The loading and failure states of a read, without a card of its own. */
export function QueryBody<T>({
  title,
  query,
  children,
}: {
  title: string;
  query: Pick<UseQueryResult<T>, 'data' | 'isError' | 'error' | 'refetch'>;
  children: (data: T) => ReactNode;
}) {
  const { t } = useTranslation();
  if (query.isError && query.data === undefined) {
    const notFound = isApiError(query.error) && query.error.kind === 'notFound';
    return (
      <View style={styles.gap}>
        <Notice tone="error">
          {t(notFound ? 'kundali.section.notFound' : 'kundali.section.loadFailed', { section: title })}
        </Notice>
        <Button variant="secondary" label={t('kundali.retry')} onPress={() => void query.refetch()} />
      </View>
    );
  }
  if (query.data === undefined) {
    return <ActivityIndicator accessibilityLabel={t('kundali.section.loading', { section: title })} />;
  }
  return <>{children(query.data)}</>;
}

export function Withheld({ reason }: { reason: string }) {
  const { t, tDynamic } = useTranslation();
  const text = tDynamic(
    `kundali.assessment.reason.${reason}`,
    undefined,
    t('kundali.assessment.reason.unknown'),
  );
  return (
    <View style={styles.gap}>
      <AppText variant="label">{t('kundali.assessment.unavailableTitle')}</AppText>
      <AppText>{t('kundali.assessment.unavailableBody', { reason: text })}</AppText>
    </View>
  );
}

export function SubHeading({ children }: { children: string }) {
  const theme = useTheme();
  return (
    <AppText
      accessibilityRole="header"
      style={{ fontWeight: weight(theme.fontWeight.bold), color: theme.colors.textPrimary }}
    >
      {children}
    </AppText>
  );
}

export type Fact = readonly [label: string, value: string | null | undefined];

/** Label and value rows. */
export function Facts({ rows, fallback }: { rows: readonly Fact[]; fallback?: string }) {
  const { t } = useTranslation();
  const theme = useTheme();
  return (
    <View>
      {rows.map(([label, value], index) => (
        <View
          key={label}
          accessible
          style={[
            styles.fact,
            index > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderColor: theme.colors.border },
          ]}
        >
          <AppText variant="secondary" style={styles.factLabel}>
            {label}
          </AppText>
          <AppText style={[styles.factValue, { fontWeight: weight(theme.fontWeight.semibold) }]}>
            {value ?? fallback ?? t('kundali.details.notAvailable')}
          </AppText>
        </View>
      ))}
    </View>
  );
}

/** A row that opens to show more. The content mounts only while open. */
export function ExpandRow({
  title,
  detail,
  badge,
  defaultOpen = false,
  accessibilityLabel,
  children,
}: {
  title: string;
  detail?: string | undefined;
  badge?: ReactNode;
  defaultOpen?: boolean;
  accessibilityLabel?: string;
  children: ReactNode;
}) {
  const theme = useTheme();
  const [open, setOpen] = useState(defaultOpen);
  return (
    <View style={[styles.expand, { borderColor: theme.colors.border, borderRadius: theme.radius.md }]}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        accessibilityLabel={accessibilityLabel ?? [title, detail].filter(Boolean).join(', ')}
        onPress={() => setOpen(!open)}
        style={[styles.expandHead, { minHeight: theme.touchTarget.minimum }]}
      >
        <View style={styles.flex}>
          <View style={styles.titleRow}>
            <AppText style={{ fontWeight: weight(theme.fontWeight.semibold) }}>{title}</AppText>
            {badge}
          </View>
          {detail !== undefined && detail !== '' && <AppText variant="secondary">{detail}</AppText>}
        </View>
        <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={18} color={theme.colors.textSecondary} />
      </Pressable>
      {open && <View style={styles.expandBody}>{children}</View>}
    </View>
  );
}

export type BadgeTone = 'good' | 'bad' | 'note' | 'neutral';

export function Badge({ tone, children }: { tone: BadgeTone; children: string }) {
  const theme = useTheme();
  const [fg, bg] = {
    good: [theme.colors.favorable, theme.colors.favorableSurface],
    bad: [theme.colors.caution, theme.colors.cautionSurface],
    note: [theme.colors.warning, theme.colors.warningSurface],
    neutral: [theme.colors.textSecondary, theme.colors.surfaceSubtle],
  }[tone] as [string, string];
  return (
    <View style={[styles.badge, { backgroundColor: bg }]}>
      <AppText style={{ color: fg, fontSize: theme.fontSize.sm, fontWeight: weight(600) }}>
        {children}
      </AppText>
    </View>
  );
}

/** Plain lines with bullets. */
export function Lines({ items }: { items: readonly string[] }) {
  return (
    <View style={styles.lines}>
      {items.map((item, index) => (
        <AppText key={`${index}-${item}`}>{`•  ${item}`}</AppText>
      ))}
    </View>
  );
}

/** Cards side by side when there is room, stacked on phones. */
export function Grid({ children, min = 300 }: { children: ReactNode; min?: number }) {
  const { width } = useWindowDimensions();
  const items = (Array.isArray(children) ? children.flat() : [children]).filter(Boolean);
  // A lone last item would stretch across the row, so items are capped at half the content width.
  const half = Math.min(width, 1200) > min * 2 + 80;
  return (
    <View style={styles.grid}>
      {items.map((child: ReactNode, index) => (
        <View key={index} style={half ? styles.gridHalf : styles.gridFull}>
          {child}
        </View>
      ))}
    </View>
  );
}

export interface TableRow {
  key: string;
  head: string;
  cells: readonly string[];
  strong?: boolean;
  /** Text colour per cell, used only alongside words that say the same. */
  colors?: readonly (string | undefined)[];
}

const CHAR = 9;
const longestWord = (text: string) => Math.max(0, ...text.split(/\s+/).map((word) => word.length));
/** Wide enough for the longest word, and for longer text to wrap over about two lines. */
const columnWidth = (texts: readonly string[], scale: number, most: number) =>
  Math.min(
    most,
    Math.max(...texts.map((text) => Math.max(longestWord(text), Math.ceil(text.length / 2)))) * CHAR + 28,
  ) * scale;

/**
 * A table that scrolls sideways under a fixed first column, so a row can always be told from its neighbours. Row
 * heights are measured on both sides and the taller one wins, which keeps wrapped text and large fonts aligned.
 */
export function DataTable({
  label,
  columns,
  rows,
}: {
  label: string;
  /** The first entry heads the fixed column. */
  columns: readonly string[];
  rows: readonly TableRow[];
}) {
  const { fontScale, width } = useWindowDimensions();
  // Heights only grow while measuring, so a new width or font size starts over.
  return (
    <TableBody
      key={`${fontScale}-${width}`}
      label={label}
      columns={columns}
      rows={rows}
      scale={Math.min(Math.max(fontScale, 1), 2)}
    />
  );
}

function TableBody({
  label,
  columns,
  rows,
  scale,
}: {
  label: string;
  columns: readonly string[];
  rows: readonly TableRow[];
  scale: number;
}) {
  const theme = useTheme();
  const [heights, setHeights] = useState<Readonly<Record<string, number>>>({});
  const measure = useCallback(
    (key: string, height: number) =>
      setHeights((current) =>
        (current[key] ?? 0) >= height - 0.5 ? current : { ...current, [key]: height },
      ),
    [],
  );
  const [first = '', ...rest] = columns;
  const headWidth = useMemo(
    () => columnWidth([first, ...rows.map((row) => row.head)], scale, 150),
    [first, rows, scale],
  );
  const widths = useMemo(
    () =>
      rest.map((title, index) =>
        columnWidth([title, ...rows.map((row) => row.cells[index] ?? '')], scale, 190),
      ),
    // `rest` is derived from `columns`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [columns, rows, scale],
  );
  const line = { borderColor: theme.colors.border, borderBottomWidth: StyleSheet.hairlineWidth };
  const headStyle = { backgroundColor: theme.colors.surfaceSubtle };
  const bold = { fontWeight: weight(theme.fontWeight.semibold) };
  const small = { fontSize: theme.fontSize.sm };
  return (
    <View
      accessibilityLabel={label}
      style={[styles.table, { borderColor: theme.colors.border, borderRadius: theme.radius.md }]}
    >
      <View style={[{ width: headWidth }, styles.tableHead, { borderColor: theme.colors.border }]}>
        {[{ key: '#head', head: first }, ...rows].map((row, index) => (
          <View
            key={row.key}
            onLayout={(event) => measure(row.key, event.nativeEvent.layout.height)}
            style={[styles.cell, line, index === 0 && headStyle, { minHeight: heights[row.key] ?? 40 }]}
          >
            <AppText style={[small, bold]}>{row.head}</AppText>
          </View>
        ))}
      </View>
      <ScrollView horizontal style={styles.flex} contentContainerStyle={styles.tableScroll}>
        <View style={styles.flex}>
          {[{ key: '#head', head: first, cells: rest, strong: true } as TableRow, ...rows].map(
            (row, index) => (
              <View
                key={row.key}
                accessible={index > 0}
                accessibilityLabel={`${row.head}. ${rest
                  .map((title, at) => `${title}: ${row.cells[at] ?? ''}`)
                  .join('. ')}`}
                onLayout={(event) => measure(row.key, event.nativeEvent.layout.height)}
                style={[
                  styles.tableRow,
                  line,
                  index === 0 && headStyle,
                  { minHeight: heights[row.key] ?? 40 },
                ]}
              >
                {row.cells.map((cell, at) => (
                  <View
                    key={at}
                    style={[styles.dataCell, { flexBasis: widths[at] ?? 60, minWidth: widths[at] ?? 60 }]}
                  >
                    <AppText
                      style={[
                        small,
                        row.strong && bold,
                        row.colors?.[at] ? { color: row.colors[at] } : undefined,
                      ]}
                    >
                      {cell}
                    </AppText>
                  </View>
                ))}
              </View>
            ),
          )}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  gap: { gap: 8 },
  section: { borderWidth: 1, overflow: 'hidden' },
  sectionHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  sectionBody: { padding: 14, gap: 12 },
  fact: { flexDirection: 'row', flexWrap: 'wrap', gap: 4, columnGap: 12, paddingVertical: 8 },
  factLabel: { flexGrow: 1, flexBasis: 120 },
  factValue: { flexGrow: 1.4, flexBasis: 150 },
  expand: { borderWidth: 1 },
  expandHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  expandBody: { paddingHorizontal: 12, paddingBottom: 12, gap: 8 },
  titleRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 },
  badge: { borderRadius: 999, paddingHorizontal: 8, paddingVertical: 1 },
  lines: { gap: 4 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 16 },
  gridHalf: { width: '48%', flexGrow: 1, maxWidth: '49%' },
  gridFull: { width: '100%' },
  table: { flexDirection: 'row', borderWidth: 1, overflow: 'hidden' },
  tableHead: { borderRightWidth: 1 },
  tableScroll: { flexGrow: 1 },
  tableRow: { flexDirection: 'row', alignItems: 'center' },
  cell: { justifyContent: 'center', paddingHorizontal: 10, paddingVertical: 8 },
  dataCell: { flexGrow: 1, paddingHorizontal: 10, paddingVertical: 8 },
});
