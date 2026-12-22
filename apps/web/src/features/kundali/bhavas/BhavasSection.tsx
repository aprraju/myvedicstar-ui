import type { ChartStyle, KundaliBhavas } from '@myvedicstar/contracts';
import { useId, useState } from 'react';

import { useTranslation } from '../../../shared/i18n/I18nProvider';
import { AssessmentSection, type SectionState } from '../assessment/AssessmentSection';
import { ChartStyleSwitch } from '../charts/ChartStyleSwitch';
import { ChartView } from '../charts/ChartView';
import styles from '../vargas/Vargas.module.css';
import { chalitChart } from './chalitChart';

function sectionState(payload: KundaliBhavas): SectionState {
  if (payload.availability === 'computed') return { availability: 'computed' };
  return { availability: payload.availability, reason: payload.reason ?? 'unknown' };
}

/** Longitude as sign, degrees and minutes within the sign. Formatting only; the value is the server's. */
function degreeInSign(longitude: number): string {
  const within = longitude - Math.floor(longitude / 30) * 30;
  const degrees = Math.floor(within);
  const minutes = Math.floor((within - degrees) * 60);
  return `${degrees}°${String(minutes).padStart(2, '0')}′`;
}

function Longitude({ value, sign }: { value: number; sign: string }) {
  return (
    <>
      {sign} {degreeInSign(value)}
    </>
  );
}

/**
 * Bhava Chalit: the bhava table (sandhi, madhya, end and occupants), the Chalit chart drawn from it, and the drishti
 * of each planet on every bhava madhya. The house frame is the server's and is stated in words above the numbers.
 */
export function BhavasSection({ section }: { section: KundaliBhavas }) {
  const { t } = useTranslation();
  const titleId = useId();
  const [style, setStyle] = useState<ChartStyle>('north-indian');

  return (
    <AssessmentSection
      state={sectionState(section)}
      titleId={titleId}
      title={t('kundali.bhavas.title')}
      intro={t('kundali.bhavas.intro')}
    >
      {() => {
        const chart = chalitChart(section);
        const aspects = section.aspects;
        return (
          <>
            <p className={styles.note}>{t(`kundali.bhavas.houseSystem.${section.houseSystem}`)}</p>
            {section.rulesVersion && (
              <p className={styles.note}>
                {t('kundali.bhavas.rulesVersion', { version: section.rulesVersion })}
              </p>
            )}
            <div className={styles.tableScroll}>
              <table className={styles.table} data-testid="bhava-table">
                <caption className={styles.caption}>{t('kundali.bhavas.tableCaption')}</caption>
                <thead>
                  <tr>
                    <th scope="col">{t('kundali.bhavas.bhava')}</th>
                    <th scope="col">{t('kundali.bhavas.start')}</th>
                    <th scope="col">{t('kundali.bhavas.mid')}</th>
                    <th scope="col">{t('kundali.bhavas.end')}</th>
                    <th scope="col">{t('kundali.bhavas.planets')}</th>
                  </tr>
                </thead>
                <tbody>
                  {(section.bhavas ?? []).map((bhava) => (
                    <tr key={bhava.number}>
                      <th scope="row">{bhava.number}</th>
                      <td>
                        <Longitude value={bhava.startLongitude} sign={bhava.startSign} />
                      </td>
                      <td>
                        <Longitude value={bhava.midLongitude} sign={bhava.midSign} />
                      </td>
                      <td>
                        <Longitude value={bhava.endLongitude} sign={bhava.endSign} />
                      </td>
                      <td>
                        {bhava.planets.length > 0 ? bhava.planets.join(', ') : t('kundali.bhavas.none')}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {chart && (
              <>
                <ChartStyleSwitch style={style} onChange={setStyle} name="chalit-chart-style" />
                <ChartView
                  response={chart}
                  style={style}
                  compact
                  title={t('kundali.bhavas.chartTitle')}
                  subtitle={t('kundali.bhavas.chartCaption')}
                />
              </>
            )}

            <h3 className={styles.subtitle}>{t('kundali.bhavas.aspectsTitle')}</h3>
            {aspects ? (
              <>
                <p className={styles.note}>{t('kundali.bhavas.aspectsIntro')}</p>
                <div className={styles.tableScroll}>
                  <table className={styles.table} data-testid="bhava-aspects">
                    <caption className={styles.caption}>{t('kundali.bhavas.aspectsCaption')}</caption>
                    <thead>
                      <tr>
                        <th scope="col">{t('kundali.bhavas.bhava')}</th>
                        {Array.from({ length: 12 }, (_, index) => (
                          <th scope="col" key={index}>
                            {index + 1}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {aspects.rows.map((row) => (
                        <tr key={row.planet}>
                          <th scope="row">
                            {t('kundali.bhavas.planetNature', {
                              planet: row.planet,
                              nature: t(`kundali.bhavas.nature.${row.nature}`),
                            })}
                          </th>
                          {row.virupas.map((value, index) => (
                            <td key={index}>{Math.round(value)}</td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {aspects.rejected.length > 0 && (
                  <p className={styles.note} data-testid="bhava-aspects-rejected">
                    {t('kundali.bhavas.aspectsRejectedRows', { planets: aspects.rejected.join(', ') })}
                  </p>
                )}
                {aspects.unsupported.length > 0 && (
                  <p className={styles.note}>
                    {t('kundali.bhavas.aspectsUnavailable', {
                      planets: aspects.unsupported.map((gap) => gap.planet).join(', '),
                    })}
                  </p>
                )}
                <p className={styles.note}>
                  {t('kundali.bhavas.rulesVersion', { version: aspects.rulesVersion })}
                </p>
              </>
            ) : section.aspectsRejected ? (
              <p className={styles.note} data-testid="bhava-aspects-rejected">
                {t('kundali.bhavas.aspectsRejected')}
              </p>
            ) : (
              <p className={styles.note}>{t('kundali.bhavas.aspectsWithheld')}</p>
            )}
          </>
        );
      }}
    </AssessmentSection>
  );
}
