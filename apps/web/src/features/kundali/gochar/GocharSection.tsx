import type { ChartStyle, DivisionalChartResponse, KundaliGochar } from '@myvedicstar/contracts';
import { useState } from 'react';

import { useTranslation } from '../../../shared/i18n/I18nProvider';
import { useFormatters } from '../../../shared/i18n/useFormatters';
import { ChartStyleSwitch } from '../charts/ChartStyleSwitch';
import { ChartView } from '../charts/ChartView';
import { useChart } from '../charts/useChart';
import styles from './Gochar.module.css';
import { useGochar } from './useGochar';

const SIGNS = [
  'Aries',
  'Taurus',
  'Gemini',
  'Cancer',
  'Leo',
  'Virgo',
  'Libra',
  'Scorpio',
  'Sagittarius',
  'Capricorn',
  'Aquarius',
  'Pisces',
] as const;

/** `12°34′` within the sign, from a sidereal longitude. Presentation only: the longitude is the engine's. */
function degreeInSign(longitude: number): string {
  const within = longitude % 30;
  const degrees = Math.floor(within);
  const minutes = Math.floor((within - degrees) * 60);
  return `${degrees}°${String(minutes).padStart(2, '0')}′`;
}

/**
 * The transit sky drawn in the chart's own shape: each graha in the sign it transits, with the natal Lagna as the
 * first house so the houses read from the birth chart. Only a re-arrangement of the gochar payload; nothing computed.
 */
export function transitChart(section: KundaliGochar): DivisionalChartResponse {
  return {
    divisional: 'D1',
    method: 'gochar',
    houses: SIGNS.map((sign) => ({
      sign,
      placements: section.grahas
        .filter((graha) => graha.sign === sign)
        .map((graha) => ({ planet: graha.graha, sign, degree: graha.longitude % 30 })),
    })),
    precision: { status: 'computed' },
    ...(section.natalLagnaSign !== undefined ? { ascendantSign: section.natalLagnaSign } : {}),
  };
}

/** A `datetime-local` value (local wall time, minutes) for an instant. */
function toLocalInput(date: Date): string {
  const offset = date.getTimezoneOffset() * 60_000;
  return new Date(date.getTime() - offset).toISOString().slice(0, 16);
}

/**
 * Gochar: where the nine grahas are at a chosen moment, read against the birth chart.
 *
 * The transit chart sits beside the natal chart (both with the natal Lagna as the first house). The table gives each
 * graha's sign, degree, nakshatra and pada, motion, houses from the Lagna and from the Moon, and the natal
 * Ashtakavarga bindus of the sign it transits. Tarabala and Chandrabala describe the transit Moon for this native.
 */
export function GocharSection({ profileId }: Readonly<{ profileId: string }>) {
  const { t } = useTranslation();
  const format = useFormatters();
  const [input, setInput] = useState('');
  const [style, setStyle] = useState<ChartStyle>('north-indian');
  const at = input === '' ? null : new Date(input).toISOString();
  const { status, section, reload } = useGochar(profileId, at);
  const natal = useChart(profileId, 1);

  return (
    <section className={styles.section} aria-labelledby="kundali-gochar-heading">
      <h2 id="kundali-gochar-heading">{t('kundali.gochar.title')}</h2>
      <p className={styles.note}>{t('kundali.gochar.intro')}</p>

      <div className={styles.controls}>
        <label className={styles.field}>
          {t('kundali.gochar.dateLabel')}
          <input
            type="datetime-local"
            value={input === '' ? toLocalInput(new Date()) : input}
            onChange={(event) => setInput(event.target.value)}
            data-testid="gochar-date"
          />
        </label>
        <button type="button" className={styles.button} onClick={() => setInput('')}>
          {t('kundali.gochar.now')}
        </button>
        <ChartStyleSwitch style={style} onChange={setStyle} />
      </div>

      {status === 'error' && (
        <p className={styles.note}>
          {t('kundali.gochar.error')}{' '}
          <button type="button" className={styles.button} onClick={reload}>
            {t('kundali.dashas.retry')}
          </button>
        </p>
      )}
      {status === 'loading' && (
        <p className={styles.note} role="status">
          {t('kundali.gochar.loading')}
        </p>
      )}

      {section && (
        <>
          <p className={styles.note} data-testid="gochar-at">
            {t('kundali.gochar.at', {
              at: format.dateTimeWithYear(section.at, section.displayTimezone),
              zone: section.displayTimezone,
            })}
          </p>

          <div className={styles.cards}>
            <div className={styles.card} data-testid="gochar-tara">
              <h3 className={styles.cardTitle}>{t('kundali.gochar.taraTitle')}</h3>
              {section.tara ? (
                <>
                  <p className={styles.cardValue}>
                    {t('kundali.gochar.taraValue', {
                      position: section.tara.position,
                      name: section.tara.name,
                    })}
                  </p>
                  <p className={styles.note}>
                    {t(`kundali.gochar.quality.${section.tara.quality}`)}
                    {' · '}
                    {t('kundali.gochar.taraFrom', {
                      janma: section.tara.janmaNakshatra,
                      transit: section.tara.transitNakshatra,
                    })}
                  </p>
                </>
              ) : (
                <p className={styles.note}>{t('kundali.gochar.unavailable')}</p>
              )}
            </div>
            <div className={styles.card} data-testid="gochar-chandrabala">
              <h3 className={styles.cardTitle}>{t('kundali.gochar.chandraTitle')}</h3>
              {section.chandraBala ? (
                <>
                  <p className={styles.cardValue}>
                    {t('kundali.gochar.chandraValue', { house: section.chandraBala.houseFromMoon })}
                  </p>
                  <p className={styles.note}>
                    {section.chandraBala.favourable
                      ? t('kundali.gochar.quality.favourable')
                      : t('kundali.gochar.quality.unfavourable')}
                  </p>
                </>
              ) : (
                <p className={styles.note}>{t('kundali.gochar.unavailable')}</p>
              )}
            </div>
          </div>

          <div className={styles.charts}>
            <ChartView
              response={transitChart(section)}
              style={style}
              title={t('kundali.gochar.transitChart')}
            />
            <ChartView
              response={natal.section ?? undefined}
              style={style}
              title={t('kundali.gochar.natalChart')}
            />
          </div>

          <div
            className={styles.tableWrap}
            tabIndex={0}
            role="region"
            aria-label={t('kundali.gochar.tableLabel')}
          >
            <table className={styles.table} data-testid="gochar-table">
              <caption className="visually-hidden">{t('kundali.gochar.tableLabel')}</caption>
              <thead>
                <tr>
                  <th scope="col">{t('kundali.gochar.column.graha')}</th>
                  <th scope="col">{t('kundali.gochar.column.sign')}</th>
                  <th scope="col">{t('kundali.gochar.column.degree')}</th>
                  <th scope="col">{t('kundali.gochar.column.nakshatra')}</th>
                  <th scope="col">{t('kundali.gochar.column.motion')}</th>
                  <th scope="col">{t('kundali.gochar.column.fromLagna')}</th>
                  <th scope="col">{t('kundali.gochar.column.fromMoon')}</th>
                  <th scope="col">{t('kundali.gochar.column.sav')}</th>
                  <th scope="col">{t('kundali.gochar.column.bav')}</th>
                </tr>
              </thead>
              <tbody>
                {section.grahas.map((graha) => (
                  <tr key={graha.graha} data-testid={`gochar-row-${graha.graha}`}>
                    <th scope="row">{graha.graha}</th>
                    <td>{graha.sign}</td>
                    <td>{degreeInSign(graha.longitude)}</td>
                    <td>
                      {t('kundali.gochar.nakshatraPada', { nakshatra: graha.nakshatra, pada: graha.pada })}
                    </td>
                    <td>
                      {graha.isRetrograde ? t('kundali.gochar.retrograde') : t('kundali.gochar.direct')}
                    </td>
                    <td>{graha.houseFromLagna ?? '—'}</td>
                    <td>{graha.houseFromMoon}</td>
                    <td>{graha.savBindus ?? '—'}</td>
                    <td>{graha.bavBindus ?? '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </section>
  );
}
