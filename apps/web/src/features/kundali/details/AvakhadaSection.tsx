import type { KundaliAvakhada } from '@myvedicstar/contracts';

import { useTranslation, useTranslator } from '../../../shared/i18n/I18nProvider';
import { AssessmentSection } from '../assessment/AssessmentSection';
import styles from './Details.module.css';
import { detailsReason, vocabulary } from './detailsText';

/**
 * The Avakhada chakra as a two-column table, then every attribute the server did not publish (Paya, Yunja, the name
 * syllable, favourable points, Ghatak, a withheld Lagna) with its reason - an absent attribute is listed, never blank.
 */
export function AvakhadaSection({ section }: { section: KundaliAvakhada }) {
  const { t } = useTranslation();
  const translator = useTranslator();
  const table = section.avakhada;
  const tableWithheld = section.unsupported.find((entry) => entry.path === 'Avakhada');
  const others = section.unsupported.filter((entry) => entry.path !== 'Avakhada');

  const rows: [string, string | null][] = table
    ? [
        [t('kundali.details.avakhada.varna'), table.varna],
        [t('kundali.details.avakhada.vashya'), table.vashya],
        [t('kundali.details.avakhada.yoni'), table.yoni],
        [t('kundali.details.avakhada.gana'), table.gana],
        [t('kundali.details.avakhada.nadi'), table.nadi],
        [t('kundali.details.avakhada.tatva'), table.tatva],
        [t('kundali.details.avakhada.moonSign'), table.moonSign],
        [t('kundali.details.avakhada.moonSignLord'), table.moonSignLord],
        [
          t('kundali.details.avakhada.nakshatra'),
          t('kundali.details.avakhada.pada', { nakshatra: table.nakshatra, pada: table.nakshatraPada }),
        ],
        [t('kundali.details.avakhada.nakshatraLord'), table.nakshatraLord],
        [t('kundali.details.avakhada.lagna'), table.lagna],
        [t('kundali.details.avakhada.lagnaLord'), table.lagnaLord],
        [t('kundali.details.avakhada.sunSidereal'), table.sunSignSidereal],
        [t('kundali.details.avakhada.sunTropical'), table.sunSignTropical],
      ]
    : [];

  return (
    <AssessmentSection
      state={{ availability: 'computed' }}
      titleId="kundali-avakhada-heading"
      title={t('kundali.details.avakhada.title')}
      intro={t('kundali.details.avakhada.intro')}
      footer={
        <p className={styles.note}>{t('kundali.details.rulesVersion', { version: section.rulesVersion })}</p>
      }
    >
      {() => (
        <>
          {table === null ? (
            <p className={styles.note}>
              {detailsReason(translator, tableWithheld?.reason ?? 'engine-unavailable')}
            </p>
          ) : (
            <div className={styles.tableWrap}>
              <table className={styles.table}>
                <caption className={styles.caption}>{t('kundali.details.avakhada.title')}</caption>
                <tbody>
                  {rows.map(([label, value]) => (
                    <tr key={label}>
                      <th scope="row" className={styles.rowHeader}>
                        {label}
                      </th>
                      <td>{value ?? t('kundali.details.notAvailable')}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {others.length > 0 && (
            <>
              <h3 className={styles.groupTitle}>{t('kundali.details.avakhada.withheldTitle')}</h3>
              <ul className={styles.withheld}>
                {others.map((entry) => (
                  <li key={entry.path}>
                    <strong>{vocabulary(translator, 'avakhada.attribute', entry.path)}</strong>:{' '}
                    {detailsReason(translator, entry.reason)}
                  </li>
                ))}
              </ul>
            </>
          )}
        </>
      )}
    </AssessmentSection>
  );
}
