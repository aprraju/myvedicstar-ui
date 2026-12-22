import type { ChartStyle, KundaliJaimini, KundaliUpagrahas, SignChart } from '@myvedicstar/contracts';
import { useId, useState } from 'react';

import { useTranslation } from '../../../shared/i18n/I18nProvider';
import { AssessmentSection, type SectionState } from '../assessment/AssessmentSection';
import { ChartStyleSwitch } from '../charts/ChartStyleSwitch';
import { ChartView } from '../charts/ChartView';
import { dms } from '../kp/format';
import styles from '../kp/Kp.module.css';

function sectionState(section: KundaliJaimini | KundaliUpagrahas): SectionState {
  if (section.availability === 'computed') return { availability: 'computed' };
  return { availability: section.availability, reason: section.reason ?? 'unknown' };
}

/** A sign chart drawn by the shared renderer: the payload is already computed, so it is drawn as such. */
function SignChartView({ chart, title, style }: { chart: SignChart; title: string; style: ChartStyle }) {
  return (
    <ChartView
      response={{
        divisional: 'D1',
        method: 'sign-chart',
        houses: chart.houses,
        precision: { status: 'computed' },
        ascendantSign: chart.ascendantSign,
      }}
      style={style}
      title={title}
    />
  );
}

/** Karakamsa and Swamsa charts (the karaka table itself is the Karakas section on the same page), and the Arudha padas with their chart. */
export function JaiminiSection({ section }: { section: KundaliJaimini }) {
  const { t } = useTranslation();
  const titleId = useId();
  const padasId = useId();
  const [style, setStyle] = useState<ChartStyle>('north-indian');
  // Older payloads listed every karaka; current ones name the Atmakaraka of the reader's scheme.
  const atmakaraka = section.atmakaraka ?? section.karakas?.find((row) => row.karaka === 'atmakaraka');

  return (
    <AssessmentSection
      state={sectionState(section)}
      titleId={titleId}
      title={t('kundali.jaimini.title')}
      intro={t('kundali.jaimini.intro')}
    >
      {() => (
        <>
          <p className={styles.conventions} data-testid="jaimini-conventions">
            {t('kundali.jaimini.conventions', {
              atmakaraka: atmakaraka ? t(`kundali.kp.lord.${atmakaraka.planet}`) : '',
              karakamsa: section.karakamsaSign ?? '',
            })}
          </p>
          <ChartStyleSwitch style={style} onChange={setStyle} />
          {section.karakamsaChart && (
            <SignChartView
              chart={section.karakamsaChart}
              title={t('kundali.jaimini.karakamsaChart')}
              style={style}
            />
          )}
          {section.swamsaChart && (
            <SignChartView
              chart={section.swamsaChart}
              title={t('kundali.jaimini.swamsaChart')}
              style={style}
            />
          )}

          <div className={styles.block}>
            <h3 className={styles.blockTitle} id={padasId}>
              {t('kundali.jaimini.padasTitle')}
            </h3>
            <p className={styles.lede}>{t('kundali.jaimini.padasRules')}</p>
            <div className={styles.tableWrap} tabIndex={0} role="region" aria-labelledby={padasId}>
              <table className={styles.table} data-testid="jaimini-padas">
                <thead>
                  <tr>
                    <th scope="col">{t('kundali.jaimini.pada')}</th>
                    <th scope="col">{t('kundali.jaimini.house')}</th>
                    <th scope="col">{t('kundali.jaimini.sign')}</th>
                    <th scope="col">{t('kundali.jaimini.lord')}</th>
                    <th scope="col">{t('kundali.jaimini.exception')}</th>
                  </tr>
                </thead>
                <tbody>
                  {(section.arudhaPadas ?? []).map((row) => (
                    <tr key={row.pada}>
                      <th scope="row">
                        {row.pada === 'A12' ? t('kundali.jaimini.upapada', { pada: row.pada }) : row.pada}
                      </th>
                      <td>{row.house}</td>
                      <td>{row.sign}</td>
                      <td>{t(`kundali.kp.lord.${row.lord}`)}</td>
                      <td>{row.exception ? t('kundali.jaimini.moved') : ''}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
          {section.arudhaChart && (
            <SignChartView
              chart={section.arudhaChart}
              title={t('kundali.jaimini.arudhaChart')}
              style={style}
            />
          )}
        </>
      )}
    </AssessmentSection>
  );
}

/** The seven upagrahas with sign, longitude, nakshatra and pada, and a Rashi chart placing them beside the grahas. */
export function UpagrahasSection({ section }: { section: KundaliUpagrahas }) {
  const { t } = useTranslation();
  const titleId = useId();
  const tableId = useId();
  const [style, setStyle] = useState<ChartStyle>('north-indian');

  return (
    <AssessmentSection
      state={sectionState(section)}
      titleId={titleId}
      title={t('kundali.upagrahas.title')}
      intro={t('kundali.upagrahas.intro')}
    >
      {() => (
        <>
          <p className={styles.conventions}>{t('kundali.upagrahas.rules')}</p>
          {section.timeBasedReason && (
            <p className={styles.lede} data-testid="upagrahas-time-withheld">
              {t('kundali.upagrahas.timeWithheld')}
            </p>
          )}
          <div className={styles.block}>
            <h3 className={styles.blockTitle} id={tableId}>
              {t('kundali.upagrahas.tableTitle')}
            </h3>
            <div className={styles.tableWrap} tabIndex={0} role="region" aria-labelledby={tableId}>
              <table className={styles.table} data-testid="upagrahas-table">
                <thead>
                  <tr>
                    <th scope="col">{t('kundali.upagrahas.name')}</th>
                    <th scope="col">{t('kundali.upagrahas.basis')}</th>
                    <th scope="col">{t('kundali.kp.longitude')}</th>
                    <th scope="col">{t('kundali.kp.sign')}</th>
                    <th scope="col">{t('kundali.upagrahas.degree')}</th>
                    <th scope="col">{t('kundali.kp.nakshatra')}</th>
                  </tr>
                </thead>
                <tbody>
                  {(section.upagrahas ?? []).map((row) => (
                    <tr key={row.name}>
                      <th scope="row">{t(`kundali.upagrahas.point.${row.name}`)}</th>
                      <td>{t(`kundali.upagrahas.basisName.${row.basis}`)}</td>
                      <td>{dms(row.longitude)}</td>
                      <td>{row.sign}</td>
                      <td>{dms(row.degree)}</td>
                      <td>
                        {t('kundali.upagrahas.nakshatraPada', { nakshatra: row.nakshatra, pada: row.pada })}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
          <ChartStyleSwitch style={style} onChange={setStyle} />
          {section.chart && (
            <SignChartView chart={section.chart} title={t('kundali.upagrahas.chartTitle')} style={style} />
          )}
        </>
      )}
    </AssessmentSection>
  );
}
