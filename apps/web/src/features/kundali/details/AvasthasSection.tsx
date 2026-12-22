import type { KundaliAvasthas } from '@myvedicstar/contracts';

import { useTranslation, useTranslator } from '../../../shared/i18n/I18nProvider';
import { AssessmentSection } from '../assessment/AssessmentSection';
import styles from './Details.module.css';
import { detailsReason, grahaName, vocabulary } from './detailsText';

/** Baladi, Jagradadi and Deeptadi avasthas per planet (BPHS 45); Vikala and Kopa are shown beside the sign state. */
export function AvasthasSection({ section }: { section: KundaliAvasthas }) {
  const { t } = useTranslation();
  const translator = useTranslator();
  const state = (code: string) => vocabulary(translator, 'avasthas.state', code);

  return (
    <AssessmentSection
      state={{ availability: 'computed' }}
      titleId="kundali-avasthas-heading"
      title={t('kundali.details.avasthas.title')}
      intro={t('kundali.details.avasthas.intro')}
      footer={
        <p className={styles.note}>{t('kundali.details.rulesVersion', { version: section.rulesVersion })}</p>
      }
    >
      {() => (
        <>
          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <caption className={styles.caption}>{t('kundali.details.avasthas.title')}</caption>
              <thead>
                <tr>
                  <th scope="col">{t('kundali.details.avasthas.planet')}</th>
                  <th scope="col">{t('kundali.details.avasthas.baladi')}</th>
                  <th scope="col">{t('kundali.details.avasthas.jagradadi')}</th>
                  <th scope="col">{t('kundali.details.avasthas.deeptadi')}</th>
                </tr>
              </thead>
              <tbody>
                {section.grahas.map((graha) => (
                  <tr key={graha.graha}>
                    <th scope="row" className={styles.rowHeader}>
                      {grahaName(translator, graha.graha)}
                    </th>
                    <td>{state(graha.baladi)}</td>
                    <td>{state(graha.jagradadi)}</td>
                    <td>{[graha.deeptadi, ...graha.deeptadiOverlays].map(state).join(', ')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {section.unsupported.length > 0 && (
            <ul className={styles.withheld}>
              {section.unsupported.map((entry) => (
                <li key={entry.path}>
                  {grahaName(translator, entry.path)}: {detailsReason(translator, entry.reason)}
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </AssessmentSection>
  );
}
