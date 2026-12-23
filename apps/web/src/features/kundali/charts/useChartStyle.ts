import { type ChartStyle, chartStyleSchema, type UserSettings } from '@myvedicstar/contracts';
import { settingsKey, useAccountSettings } from '@myvedicstar/query-cache';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useSyncExternalStore } from 'react';

import { useAuth } from '../../../shared/auth';
import { useServices } from '../../../shared/services/ServicesContext';
import { preferenceStorage } from '../../../shared/storage/preference-storage';

/** Used by anyone who has not chosen a style (and by every signed-out visit without a choice). */
export const DEFAULT_CHART_STYLE: ChartStyle = 'south-indian';

/** The device-only preference used before the style became an account setting; read once to migrate it. */
export const LEGACY_CHART_STYLE_KEY = 'kundali.chartStyle';

/**
 * The tab's own choice: what a signed-out visitor picked, or what a signed-in reader picked while the save is still on
 * its way (or failed). Kept in memory only - the account setting is the one place a style is remembered.
 */
let sessionStyle: ChartStyle | undefined;
const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};
const readSession = () => sessionStyle;
const setSession = (next: ChartStyle | undefined) => {
  sessionStyle = next;
  for (const listener of listeners) listener();
};
let migrated = false;

/** Test seam: forget the tab's choice and the one-time migration, as a fresh page load would. */
export function resetChartStyleSession() {
  sessionStyle = undefined;
  migrated = false;
}

/** The style to draw: the tab's pending choice, else the account setting, else South Indian. */
export function resolveChartStyle(
  saved: ChartStyle | undefined,
  session: ChartStyle | undefined,
): ChartStyle {
  return session ?? saved ?? DEFAULT_CHART_STYLE;
}

/**
 * The chart drawing style (North, South or East Indian). It is the account's "Kundali Settings" chart style, so it
 * follows the reader across devices; the in-page switch updates that same setting. Presentation only: changing it
 * redraws the same placements and never refetches a chart.
 */
export function useChartStyle(): [ChartStyle, (next: ChartStyle) => void] {
  const { api } = useServices();
  const { user } = useAuth();
  const userId = user?.id;
  const cache = useQueryClient();
  const { query } = useAccountSettings(api, userId);
  const session = useSyncExternalStore(subscribe, readSession, readSession);
  const settings = query.data;

  const save = useMutation({
    // One save at a time per account, each built from the latest settings, so quick toggles never send a stale revision.
    scope: { id: `settings-chart-style-${userId ?? 'signed-out'}` },
    mutationFn: async (chartStyle: ChartStyle) => {
      const current = cache.getQueryData<UserSettings>(settingsKey(userId));
      if (!current) throw new Error('Settings are not loaded.');
      if (current.chartStyle === chartStyle) return current;
      return api.settings.save({
        defaultTradition: current.defaultTradition,
        defaultLocationId: current.defaultLocationId,
        revision: current.revision,
        chartStyle,
      });
    },
    retry: false,
    onSuccess: (data, chartStyle) => {
      cache.setQueryData(settingsKey(userId), data);
      // The setting now says the same thing; keep a later choice that is still being saved.
      if (sessionStyle === chartStyle) setSession(undefined);
    },
  });
  const { mutate } = save;

  // Move a choice remembered on this device into the account once, if the account has never saved settings.
  useEffect(() => {
    if (migrated) return;
    const legacy = preferenceStorage.read(LEGACY_CHART_STYLE_KEY, chartStyleSchema);
    if (!legacy) {
      migrated = true;
      return;
    }
    if (!userId) {
      if (sessionStyle === undefined) setSession(legacy);
      return;
    }
    if (!settings) return;
    migrated = true;
    preferenceStorage.remove(LEGACY_CHART_STYLE_KEY);
    if (settings.revision === 0 && settings.chartStyle !== legacy) {
      setSession(legacy);
      mutate(legacy);
    } else if (sessionStyle === legacy) setSession(undefined);
  }, [userId, settings, mutate]);

  const setStyle = useCallback(
    (next: ChartStyle) => {
      setSession(next);
      if (userId && settings) mutate(next);
    },
    [userId, settings, mutate],
  );
  return [resolveChartStyle(settings?.chartStyle, session), setStyle];
}
