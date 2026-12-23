import {
  type Ayanamsa,
  ayanamsaSchema,
  ayanamsaValues,
  type ChartStyle,
  chartStyleSchema,
  chartStyleValues,
  type DashaSystem,
  dashaSystemSchema,
  dashaSystemValues,
} from '@myvedicstar/contracts';
import { useAccountSettings } from '@myvedicstar/query-cache';
import { useState } from 'react';

import { Button } from '../../shared/components/Button';
import { useTranslation } from '../../shared/i18n/I18nProvider';
import { useServices } from '../../shared/services/ServicesContext';
import styles from '../profile/ProfilePage.module.css';

/**
 * The account's Kundali preferences, saved on their own so a change here never resubmits the site defaults above it.
 * Kundali pages read the chart style and the dasha system from these settings (South Indian and Vimshottari until the
 * reader chooses).
 */
export function KundaliSettingsSection({ userId }: { userId: string | undefined }) {
  const { api } = useServices();
  const { t } = useTranslation();
  const { query, save } = useAccountSettings(api, userId);
  const [edits, setEdits] = useState<{
    chartStyle?: ChartStyle;
    ayanamsa?: Ayanamsa;
    dashaSystem?: DashaSystem;
  }>({});
  const data = query.data;
  const busy = save.isPending;
  return (
    <section aria-labelledby="kundali-settings-title">
      <h2 id="kundali-settings-title">{t('settingsPreferences.kundali.title')}</h2>
      <p>{t('settingsPreferences.kundali.intro')}</p>
      {data && (
        <form
          onSubmit={(event) => {
            event.preventDefault();
            if (busy) return;
            save.mutate(
              {
                defaultTradition: data.defaultTradition,
                defaultLocationId: data.defaultLocationId,
                revision: data.revision,
                chartStyle: edits.chartStyle ?? data.chartStyle,
                ayanamsa: edits.ayanamsa ?? data.ayanamsa,
                dashaSystem: edits.dashaSystem ?? data.dashaSystem,
              },
              { onSuccess: () => setEdits({}) },
            );
          }}
        >
          <fieldset
            className={styles.fields}
            aria-label={t('settingsPreferences.kundali.title')}
            disabled={busy}
          >
            <div className={styles.field}>
              <label htmlFor="chart-style">{t('settingsPreferences.chartStyle.label')}</label>
              <select
                id="chart-style"
                value={edits.chartStyle ?? data.chartStyle}
                onChange={(event) => {
                  save.reset();
                  setEdits((current) => ({
                    ...current,
                    chartStyle: chartStyleSchema.parse(event.target.value),
                  }));
                }}
              >
                {chartStyleValues.map((value) => (
                  <option key={value} value={value}>
                    {t(`settingsPreferences.chartStyle.options.${value}`)}
                  </option>
                ))}
              </select>
            </div>
            <div className={styles.field}>
              <label htmlFor="ayanamsa">{t('settingsPreferences.ayanamsa.label')}</label>
              <select
                id="ayanamsa"
                value={edits.ayanamsa ?? data.ayanamsa}
                onChange={(event) => {
                  save.reset();
                  setEdits((current) => ({ ...current, ayanamsa: ayanamsaSchema.parse(event.target.value) }));
                }}
              >
                {ayanamsaValues.map((value) => (
                  <option key={value} value={value}>
                    {t(`settingsPreferences.ayanamsa.options.${value}`)}
                  </option>
                ))}
              </select>
            </div>
            <div className={styles.field}>
              <label htmlFor="dasha-system">{t('settingsPreferences.dashaSystem.label')}</label>
              <select
                id="dasha-system"
                value={edits.dashaSystem ?? data.dashaSystem}
                onChange={(event) => {
                  save.reset();
                  setEdits((current) => ({
                    ...current,
                    dashaSystem: dashaSystemSchema.parse(event.target.value),
                  }));
                }}
              >
                {dashaSystemValues.map((value) => (
                  <option key={value} value={value}>
                    {t(`settingsPreferences.dashaSystem.options.${value}`)}
                  </option>
                ))}
              </select>
            </div>
          </fieldset>
          {save.isError && <p role="alert">{t('settingsPreferences.kundali.saveFailed')}</p>}
          {save.isSuccess && <p role="status">{t('settingsPreferences.kundali.saved')}</p>}
          <Button type="submit" loading={busy} disabled={busy}>
            {t('settingsPreferences.kundali.save')}
          </Button>
        </form>
      )}
    </section>
  );
}
