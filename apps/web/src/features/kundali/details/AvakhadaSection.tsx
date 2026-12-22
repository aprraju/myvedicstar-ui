import type { KundaliAvakhada } from '@myvedicstar/contracts';
import type { ReactNode } from 'react';

import { useTranslation, useTranslator } from '../../../shared/i18n/I18nProvider';
import { AssessmentSection } from '../assessment/AssessmentSection';
import styles from './Details.module.css';
import { detailsReason, vocabulary } from './detailsText';

type Row = [string, ReactNode];

/**
 * The Avakhada chakra as a two-column table (with Paya, Yunja and the name syllable), the favourable points and the
 * Ghatak table in the same style, then every attribute the server did not publish (a withheld Lagna or Paya) with its
 * reason - an absent attribute is listed, never blank. Values read from tables that differ between almanacs carry the
 * convention they were read by.
 */
export function AvakhadaSection({ section }: { section: KundaliAvakhada }) {
  const { t } = useTranslation();
  const translator = useTranslator();
  const table = section.avakhada;
  const tableWithheld = section.unsupported.find((entry) => entry.path === 'Avakhada');
  const others = section.unsupported.filter((entry) => entry.path !== 'Avakhada');

  const withConvention = (value: string, convention: string) => (
    <>
      {value}{' '}
      <span className={styles.convention}>({vocabulary(translator, 'avakhada.convention', convention)})</span>
    </>
  );

  const rows: [string, ReactNode][] = table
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
        ...(table.paya === undefined
          ? []
          : ([
              [
                t('kundali.details.avakhada.paya'),
                table.paya === null ? null : withConvention(table.paya.value, table.paya.convention),
              ],
            ] as Row[])),
        ...(table.payaByNakshatra
          ? ([
              [
                t('kundali.details.avakhada.payaByNakshatra'),
                withConvention(table.payaByNakshatra.value, table.payaByNakshatra.convention),
              ],
            ] as Row[])
          : []),
        ...(table.yunja
          ? ([
              [
                t('kundali.details.avakhada.yunja'),
                withConvention(table.yunja.value, table.yunja.convention),
              ],
            ] as Row[])
          : []),
        ...(table.namakshar
          ? ([
              [
                t('kundali.details.avakhada.namakshar'),
                withConvention(
                  t('kundali.details.avakhada.syllable', {
                    syllable: table.namakshar.syllable,
                    devanagari: table.namakshar.devanagari,
                  }),
                  table.namakshar.convention,
                ),
              ],
            ] as Row[])
          : []),
      ]
    : [];

  const favourable = table?.favourablePoints;
  const favourableRows: Row[] = favourable
    ? [
        [t('kundali.details.avakhada.favourable.lord'), favourable.lord],
        [t('kundali.details.avakhada.favourable.weekday'), favourable.weekday],
        [t('kundali.details.avakhada.favourable.number'), String(favourable.number)],
        [t('kundali.details.avakhada.favourable.colour'), favourable.colour],
        [t('kundali.details.avakhada.favourable.gem'), favourable.gem],
        [t('kundali.details.avakhada.favourable.direction'), favourable.direction],
        [t('kundali.details.avakhada.favourable.deity'), favourable.deity],
      ]
    : [];

  const ghatak = table?.ghatak;
  const ghatakRows: Row[] = ghatak
    ? [
        [t('kundali.details.avakhada.ghatak.month'), ghatak.month],
        [
          t('kundali.details.avakhada.ghatak.tithi'),
          t('kundali.details.avakhada.ghatak.tithiValue', {
            group: ghatak.tithiGroup,
            tithis: ghatak.tithis.join(', '),
          }),
        ],
        [t('kundali.details.avakhada.ghatak.weekday'), ghatak.weekday],
        [t('kundali.details.avakhada.ghatak.nakshatra'), ghatak.nakshatra],
        [t('kundali.details.avakhada.ghatak.yoga'), ghatak.yoga],
        [t('kundali.details.avakhada.ghatak.karana'), ghatak.karana],
        [t('kundali.details.avakhada.ghatak.prahar'), String(ghatak.prahar)],
        [t('kundali.details.avakhada.ghatak.moonSignMale'), ghatak.moonSignMale],
        [t('kundali.details.avakhada.ghatak.moonSignFemale'), ghatak.moonSignFemale],
        [t('kundali.details.avakhada.ghatak.lagnaSameSex'), ghatak.lagnaSameSex],
        [t('kundali.details.avakhada.ghatak.lagnaOppositeSex'), ghatak.lagnaOppositeSex],
      ]
    : [];

  const twoColumn = (caption: string, body: Row[], note?: ReactNode) => (
    <div className={styles.tableWrap}>
      <table className={styles.table}>
        <caption className={styles.caption}>
          {caption}
          {note ? <> {note}</> : null}
        </caption>
        <tbody>
          {body.map(([label, value]) => (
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
  );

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
            <>
              {twoColumn(t('kundali.details.avakhada.title'), rows)}
              {favourable &&
                twoColumn(
                  t('kundali.details.avakhada.favourable.title'),
                  favourableRows,
                  <span className={styles.convention}>
                    ({vocabulary(translator, 'avakhada.convention', favourable.convention)})
                  </span>,
                )}
              {ghatak &&
                twoColumn(
                  t('kundali.details.avakhada.ghatak.title'),
                  ghatakRows,
                  <span className={styles.convention}>
                    ({vocabulary(translator, 'avakhada.convention', ghatak.convention)})
                  </span>,
                )}
            </>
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
