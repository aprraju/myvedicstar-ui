import {
  ayanamsaSchema,
  ayanamsaValues,
  chartStyleSchema,
  chartStyleValues,
  dashaSystemSchema,
  dashaSystemValues,
} from '@myvedicstar/contracts';
import { toAccountLocation, useAccountSettings, useSavedLocations } from '@myvedicstar/query-cache';
import { useState } from 'react';
import { View } from 'react-native';

import { useAuth } from '../../shared/auth';
import { AppText, Button, Notice, Screen } from '../../shared/components';
import { useTranslation } from '../../shared/i18n';
import { useServices } from '../../shared/services';
import { useLocationState } from '../location/LocationProvider';
import { useTradition, useTraditions } from '../tradition/TraditionProvider';

export function SettingsScreen() {
  const { user } = useAuth();
  return user ? (
    <SettingsForm key={user.id} userId={user.id} />
  ) : (
    <Screen>
      <Notice>Sign in to manage your settings.</Notice>
    </Screen>
  );
}
function SettingsForm({ userId }: { userId: string }) {
  const { api, config, queryClient } = useServices();
  const { t } = useTranslation();
  const { query, save } = useAccountSettings(api, userId);
  const locations = useSavedLocations(api, userId);
  const traditions = useTraditions();
  const { applyDefault: applyLocation, openSheet } = useLocationState();
  const { applyDefault: applyTradition } = useTradition();
  const [edits, setEdits] = useState<{
    tradition?: string;
    location?: string;
    chartStyle?: string;
    ayanamsa?: string;
    dashaSystem?: string;
  }>({});
  const data = query.data;
  const selectedLocation = edits.location ?? data?.defaultLocationId ?? '';
  const busy = save.isPending || locations.remove.isPending;
  return (
    <Screen>
      <AppText variant="title">Settings</AppText>
      <AppText>Save defaults for future sign-ins. Temporary choices do not change these preferences.</AppText>
      {query.isPending && <AppText accessibilityLiveRegion="polite">Loading settings…</AppText>}
      {query.isError && (
        <>
          <Notice tone="error">Settings could not be loaded.</Notice>
          <Button label="Try again" onPress={() => void query.refetch()} />
        </>
      )}
      <AppText variant="heading">Default Tradition</AppText>
      <View accessibilityRole="radiogroup" accessibilityLabel="Default Tradition">
        {[{ key: '', name: 'Use application default' }, ...(traditions.data?.traditions ?? [])].map(
          (item) => {
            const checked = (edits.tradition ?? data?.defaultTradition ?? '') === item.key;
            return (
              <Button
                key={item.key}
                variant={checked ? 'primary' : 'secondary'}
                disabled={busy || !data}
                label={item.name}
                accessibilityState={{ checked, disabled: busy || !data }}
                onPress={() => {
                  save.reset();
                  setEdits((current) => ({ ...current, tradition: item.key }));
                }}
              />
            );
          },
        )}
      </View>
      <AppText variant="heading">Default Location</AppText>
      <Button
        label="Use existing location fallback"
        variant={!selectedLocation ? 'primary' : 'secondary'}
        disabled={busy || !data}
        onPress={() => setEdits((current) => ({ ...current, location: '' }))}
      />
      {locations.query.data?.map((item) => (
        <Button
          key={item.locationId}
          label={toAccountLocation(item).label}
          variant={selectedLocation === item.locationId ? 'primary' : 'secondary'}
          disabled={busy || !data}
          onPress={() => {
            save.reset();
            setEdits((current) => ({ ...current, location: item.locationId }));
          }}
        />
      ))}
      {data && (
        <>
          <AppText variant="heading">{t('settingsPreferences.chartStyle.label')}</AppText>
          <View accessibilityRole="radiogroup" accessibilityLabel={t('settingsPreferences.chartStyle.label')}>
            {chartStyleValues.map((value) => {
              const checked = (edits.chartStyle ?? data.chartStyle) === value;
              return (
                <Button
                  key={value}
                  label={t(`settingsPreferences.chartStyle.options.${value}`)}
                  variant={checked ? 'primary' : 'secondary'}
                  disabled={busy}
                  accessibilityState={{ checked, disabled: busy }}
                  onPress={() => {
                    save.reset();
                    setEdits((current) => ({ ...current, chartStyle: value }));
                  }}
                />
              );
            })}
          </View>
          <AppText variant="heading">{t('settingsPreferences.ayanamsa.label')}</AppText>
          <View accessibilityRole="radiogroup" accessibilityLabel={t('settingsPreferences.ayanamsa.label')}>
            {ayanamsaValues.map((value) => {
              const checked = (edits.ayanamsa ?? data.ayanamsa) === value;
              return (
                <Button
                  key={value}
                  label={t(`settingsPreferences.ayanamsa.options.${value}`)}
                  variant={checked ? 'primary' : 'secondary'}
                  disabled={busy}
                  accessibilityState={{ checked, disabled: busy }}
                  onPress={() => {
                    save.reset();
                    setEdits((current) => ({ ...current, ayanamsa: value }));
                  }}
                />
              );
            })}
          </View>
          <AppText variant="heading">{t('settingsPreferences.dashaSystem.label')}</AppText>
          <View
            accessibilityRole="radiogroup"
            accessibilityLabel={t('settingsPreferences.dashaSystem.label')}
          >
            {dashaSystemValues.map((value) => {
              const checked = (edits.dashaSystem ?? data.dashaSystem) === value;
              return (
                <Button
                  key={value}
                  label={t(`settingsPreferences.dashaSystem.options.${value}`)}
                  variant={checked ? 'primary' : 'secondary'}
                  disabled={busy}
                  accessibilityState={{ checked, disabled: busy }}
                  onPress={() => {
                    save.reset();
                    setEdits((current) => ({ ...current, dashaSystem: value }));
                  }}
                />
              );
            })}
          </View>
        </>
      )}
      {save.isError && (
        <Notice tone="error">Settings could not be saved. Reload if another session changed them.</Notice>
      )}
      {save.isSuccess && <Notice>Your settings have been saved.</Notice>}
      <Button
        label="Save"
        loading={save.isPending}
        disabled={busy || !data}
        onPress={() => {
          if (!data || busy) return;
          save.mutate(
            {
              defaultTradition: (edits.tradition ?? data.defaultTradition) || null,
              defaultLocationId: selectedLocation || null,
              revision: data.revision,
              chartStyle: chartStyleSchema.parse(edits.chartStyle ?? data.chartStyle),
              ayanamsa: ayanamsaSchema.parse(edits.ayanamsa ?? data.ayanamsa),
              dashaSystem: dashaSystemSchema.parse(edits.dashaSystem ?? data.dashaSystem),
            },
            {
              onSuccess: (result) => {
                setEdits({});
                // Charts are calculated with these preferences.
                queryClient.removeQueries({ queryKey: ['kundali'] });
                applyTradition(result.defaultTradition ?? config.defaultTradition);
                applyLocation(result.defaultLocation ? toAccountLocation(result.defaultLocation) : null);
              },
            },
          );
        }}
      />
      <AppText variant="heading">Saved Locations</AppText>
      <Button label="Add location" variant="secondary" onPress={openSheet} />
      {(locations.query.isError || locations.remove.isError) && (
        <>
          <Notice tone="error">Saved locations could not be updated.</Notice>
          <Button label="Reload locations" onPress={() => void locations.query.refetch()} />
        </>
      )}
      {locations.query.isSuccess && !locations.query.data.length && (
        <AppText>No saved locations yet.</AppText>
      )}
      {locations.query.data?.map((item) => (
        <View key={item.locationId}>
          <AppText>
            {toAccountLocation(item).label}
            {data?.defaultLocationId === item.locationId ? ' — Default; deleting restores the fallback' : ''}
          </AppText>
          <Button
            label={`Delete ${toAccountLocation(item).label}`}
            variant="ghost"
            disabled={busy}
            onPress={() =>
              locations.remove.mutate(item.locationId, {
                onSuccess: () => {
                  if (data?.defaultLocationId === item.locationId) {
                    setEdits((current) => ({ ...current, location: '' }));
                    applyLocation(null);
                  }
                },
              })
            }
          />
        </View>
      ))}
    </Screen>
  );
}
