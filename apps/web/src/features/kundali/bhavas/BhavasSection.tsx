import type { KundaliBhavas } from '@myvedicstar/contracts';
import { chalitChart } from '@myvedicstar/kundali-model/chalit-chart';
import { useId } from 'react';

import { useTranslation } from '../../../shared/i18n/I18nProvider';
import { AssessmentSection, type SectionState } from '../assessment/AssessmentSection';
import { ChartView } from '../charts/ChartView';
import { useChartStyle } from '../charts/useChartStyle';
import styles from '../vargas/Vargas.module.css';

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
 * Bhava Chalit: the bhava table (beginning, middle and occupants), the Chalit chart drawn from it, and the drishti of
 * each planet on every bhava madhya.
 */
export function BhavasSection({ section }: { section: KundaliBhavas }) {
  const { t } = useTranslation();
  const titleId = useId();
  const [style] = useChartStyle();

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
            <div className={styles.tableScroll}>
              <table className={styles.table} data-testid="bhava-table">
                <caption className="visually-hidden">{t('kundali.bhavas.tableCaption')}</caption>
                <thead>
                  <tr>
                    <th scope="col">{t('kundali.bhavas.bhava')}</th>
                    <th scope="col">{t('kundali.bhavas.start')}</th>
                    <th scope="col">{t('kundali.bhavas.mid')}</th>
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
                        {bhava.planets.length > 0 ? bhava.planets.join(', ') : t('kundali.bhavas.empty')}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {chart && (
              <>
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
                    <caption className="visually-hidden">{t('kundali.bhavas.aspectsCaption')}</caption>
                    <thead>
                      <tr>
                        <th scope="col">{t('kundali.bhavas.planet')}</th>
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
                          <th scope="row">{row.planet}</th>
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
