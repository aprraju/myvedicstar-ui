import { type ChartStyle, chartStyleValues } from '@myvedicstar/contracts';
import { useCallback, useSyncExternalStore } from 'react';
import { z } from 'zod';

import { preferenceStorage } from '../../../shared/storage/preference-storage';

const KEY = 'kundali.chartStyle';
const schema = z.enum(chartStyleValues);
const DEFAULT_STYLE: ChartStyle = 'north-indian';

// Every chart on the page (the overview's two and the Charts page) follows one choice, so a change re-renders them all.
const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};
const read = (): ChartStyle => preferenceStorage.read(KEY, schema) ?? DEFAULT_STYLE;

/**
 * The chart drawing style (North, South or East Indian), remembered on this device. Presentation only: it never
 * reaches the API, and changing it redraws the same placements.
 */
export function useChartStyle(): [ChartStyle, (next: ChartStyle) => void] {
  const style = useSyncExternalStore(subscribe, read, () => DEFAULT_STYLE);
  const setStyle = useCallback((next: ChartStyle) => {
    preferenceStorage.write(KEY, next);
    for (const listener of listeners) listener();
  }, []);
  return [style, setStyle];
}
