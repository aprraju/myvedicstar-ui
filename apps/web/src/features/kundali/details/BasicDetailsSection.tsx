import type { KundaliBasicDetails } from '@myvedicstar/contracts';
import { Fragment } from 'react';

import { useTranslation, useTranslator } from '../../../shared/i18n/I18nProvider';
import { AssessmentSection } from '../assessment/AssessmentSection';
import { conventionLabel } from '../conventionLabels';
import styles from './Details.module.css';
import { detailsReason, dms, hms, signedMinutes, utcOffset } from './detailsText';

/** A labelled value list. Each row is a fact the server sent; nothing here is computed beyond formatting. */
function Facts({ rows }: { rows: [label: string, value: string | null][] }) {
  const { t } = useTranslation();
  return (
    <dl className={styles.facts}>
      {rows.map(([label, value]) => (
        <Fragment key={label}>
          <dt>{label}</dt>
          <dd>{value ?? t('kundali.details.notAvailable')}</dd>
        </Fragment>
      ))}
    </dl>
  );
}

/** `2024-04-10T03:38:50.16` (a wall clock, no zone) as `2024-04-10 03:38:50`. */
function wallClock(value: string): string {
  return value.replace('T', ' ').slice(0, 19);
}

/**
 * Basic details: birth data, the Panchang at the birth moment and the astronomical constants.
 *
 * Times are shown in the birth place's own zone; UTC and local mean time are shown as the server computed them. A
 * Panchang or astronomy block the server withheld (an inexact birth time) is replaced by its reason, never by blanks.
 */
export function BasicDetailsSection({ section }: { section: KundaliBasicDetails }) {
  const { t, locale } = useTranslation();
  const translator = useTranslator();
  const { birth, panchang, astronomy } = section;
  const zone = birth.timezoneId;

  const clock = (instant: string | null, timeZone: string) =>
    instant === null
      ? null
      : new Intl.DateTimeFormat(locale, { timeStyle: 'medium', timeZone }).format(new Date(instant));
  const dateTime = (instant: string, timeZone: string) =>
    new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'medium', timeZone }).format(
      new Date(instant),
    );
  const withheld = (path: string) => section.unsupported.find((entry) => entry.path === path);

  const panchangWithheld = withheld('Panchang');
  const astronomyWithheld = withheld('Astronomy');

  return (
    <AssessmentSection
      state={{ availability: 'computed' }}
      titleId="kundali-basic-details-heading"
      title={t('kundali.details.basic.title')}
      intro={t('kundali.details.basic.intro')}
      footer={
        <p className={styles.note}>{t('kundali.details.rulesVersion', { version: section.rulesVersion })}</p>
      }
    >
      {() => (
        <div className={styles.grid}>
          <section className={styles.group} aria-labelledby="kundali-basic-birth">
            <h3 className={styles.groupTitle} id="kundali-basic-birth">
              {t('kundali.details.basic.birthTitle')}
            </h3>
            <Facts
              rows={[
                [t('kundali.details.basic.date'), birth.date],
                [t('kundali.details.basic.time'), birth.time],
                [t('kundali.details.basic.weekday'), birth.civilWeekday],
                [t('kundali.details.basic.place'), birth.place],
                [t('kundali.details.basic.latitude'), dms(birth.latitude)],
                [t('kundali.details.basic.longitude'), dms(birth.longitude)],
                [t('kundali.details.basic.timezone'), birth.timezoneId],
                [
                  t('kundali.details.basic.zoneOffset'),
                  birth.zoneOffsetMinutes === null ? null : utcOffset(birth.zoneOffsetMinutes),
                ],
                [
                  t('kundali.details.basic.lmtCorrection'),
                  birth.localMeanTimeCorrectionMinutes === null
                    ? null
                    : signedMinutes(birth.localMeanTimeCorrectionMinutes),
                ],
                [
                  t('kundali.details.basic.lmt'),
                  birth.localMeanTime === null ? null : wallClock(birth.localMeanTime),
                ],
                [t('kundali.details.basic.utc'), birth.utc === null ? null : dateTime(birth.utc, 'UTC')],
              ]}
            />
          </section>

          <section className={styles.group} aria-labelledby="kundali-basic-panchang">
            <h3 className={styles.groupTitle} id="kundali-basic-panchang">
              {t('kundali.details.basic.panchangTitle')}
            </h3>
            {panchang === null ? (
              <p className={styles.note}>
                {detailsReason(translator, panchangWithheld?.reason ?? 'engine-unavailable')}
              </p>
            ) : (
              <>
                <Facts
                  rows={[
                    [
                      t('kundali.details.basic.tithi'),
                      `${panchang.tithi} (${t('kundali.details.basic.tithiElapsed', {
                        percent: Math.round(panchang.tithiElapsed * 100),
                      })})`,
                    ],
                    [t('kundali.details.basic.paksha'), panchang.paksha],
                    [t('kundali.details.basic.yoga'), panchang.yoga],
                    [t('kundali.details.basic.karana'), panchang.karana],
                    [t('kundali.details.basic.vara'), panchang.vara],
                    [t('kundali.details.basic.sunrise'), clock(panchang.sunrise, zone)],
                    [t('kundali.details.basic.sunset'), clock(panchang.sunset, zone)],
                    [
                      t('kundali.details.basic.dayDuration'),
                      panchang.dayDurationMinutes === null
                        ? null
                        : t('kundali.details.basic.hoursMinutes', {
                            hours: Math.floor(panchang.dayDurationMinutes / 60),
                            minutes: Math.round(panchang.dayDurationMinutes % 60),
                          }),
                    ],
                    [
                      t('kundali.details.basic.ishtkaal'),
                      panchang.ishtkaalGhati === null || panchang.ishtkaalPala === null
                        ? null
                        : t('kundali.details.basic.ghatiPala', {
                            ghati: panchang.ishtkaalGhati,
                            pala: panchang.ishtkaalPala,
                          }),
                    ],
                  ]}
                />
                {withheld('Panchang.Sunrise') && (
                  <p className={styles.note}>{detailsReason(translator, 'no-sunrise')}</p>
                )}
                <p className={styles.note}>{t('kundali.details.basic.sunriseConvention')}</p>
              </>
            )}
          </section>

          <section className={styles.group} aria-labelledby="kundali-basic-astronomy">
            <h3 className={styles.groupTitle} id="kundali-basic-astronomy">
              {t('kundali.details.basic.astronomyTitle')}
            </h3>
            {astronomy === null ? (
              <p className={styles.note}>
                {detailsReason(translator, astronomyWithheld?.reason ?? 'engine-unavailable')}
              </p>
            ) : (
              <Facts
                rows={[
                  [
                    t('kundali.details.basic.ayanamsa'),
                    `${conventionLabel(translator, 'ayanamsa', astronomy.ayanamsa)} ${dms(astronomy.ayanamsaDegrees)}`,
                  ],
                  [t('kundali.details.basic.julianDay'), astronomy.julianDayUt.toFixed(5)],
                  [t('kundali.details.basic.obliquity'), dms(astronomy.trueObliquityDegrees)],
                  [t('kundali.details.basic.siderealTime'), hms(astronomy.localSiderealTimeDegrees)],
                ]}
              />
            )}
          </section>
        </div>
      )}
    </AssessmentSection>
  );
}
