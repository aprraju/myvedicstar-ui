import { type KarakaScheme, karakaSchemeValues, type KundaliKarakas } from '@myvedicstar/contracts';
import { detailsReason, grahaName, vocabulary } from '@myvedicstar/kundali-model/details-text';

import { DropdownSelect } from '../../../shared/components/DropdownSelect';
import { useTranslation, useTranslator } from '../../../shared/i18n/I18nProvider';
import { AssessmentSection } from '../assessment/AssessmentSection';
import styles from './Details.module.css';

/**
 * Jaimini karakas: the Chara karakas under the chosen scheme (seven or eight, BPHS 32) and the fixed Sthira karakas.
 * The scheme is a request option - switching it asks the server again; nothing is re-ranked here.
 */
export function KarakasSection({
  section,
  scheme,
  onSchemeChange,
}: {
  section: KundaliKarakas;
  scheme: KarakaScheme;
  onSchemeChange: (scheme: KarakaScheme) => void;
}) {
  const { t } = useTranslation();
  const translator = useTranslator();
  const charaWithheld = section.unsupported.find((entry) => entry.path === 'Chara');

  return (
    <AssessmentSection
      state={{ availability: 'computed' }}
      titleId="kundali-karakas-heading"
      title={t('kundali.details.karakas.title')}
      intro={t('kundali.details.karakas.intro')}
    >
      {() => (
        <>
          <div className={styles.controls}>
            <span id="kundali-karaka-scheme">{t('kundali.details.karakas.scheme')}</span>
            {/* The site's own dropdown: its list opens under the field, inside the page, in the theme's colours. */}
            <div className={styles.controlField}>
              <DropdownSelect
                labelledBy="kundali-karaka-scheme"
                value={scheme}
                options={karakaSchemeValues.map((value) => ({
                  value,
                  label: vocabulary(translator, 'karakas.schemeOption', value),
                }))}
                onChange={onSchemeChange}
              />
            </div>
          </div>

          <h3 className={styles.groupTitle} id="kundali-karakas-chara">
            {t('kundali.details.karakas.chara')}
          </h3>
          {section.chara.length === 0 ? (
            <p className={styles.note}>
              {detailsReason(translator, charaWithheld?.reason ?? 'engine-unavailable')}
            </p>
          ) : (
            <div className={styles.tableWrap}>
              <table className={styles.table} aria-labelledby="kundali-karakas-chara">
                <thead>
                  <tr>
                    <th scope="col">{t('kundali.details.karakas.karaka')}</th>
                    <th scope="col">{t('kundali.details.karakas.planet')}</th>
                  </tr>
                </thead>
                <tbody>
                  {section.chara.map((karaka) => (
                    <tr key={karaka.role}>
                      <th scope="row" className={styles.rowHeader}>
                        {vocabulary(translator, 'karakas.role', karaka.role)}
                      </th>
                      <td>
                        {grahaName(translator, karaka.graha)}
                        {karaka.tiedWithPrevious && ` (${t('kundali.details.karakas.tied')})`}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <h3 className={styles.groupTitle} id="kundali-karakas-sthira">
            {t('kundali.details.karakas.sthira')}
          </h3>
          <div className={styles.tableWrap}>
            <table className={styles.table} aria-labelledby="kundali-karakas-sthira">
              <thead>
                <tr>
                  <th scope="col">{t('kundali.details.karakas.planet')}</th>
                  <th scope="col">{t('kundali.details.karakas.signifies')}</th>
                </tr>
              </thead>
              <tbody>
                {section.sthira.map((karaka) => (
                  <tr key={karaka.graha}>
                    <th scope="row" className={styles.rowHeader}>
                      {grahaName(translator, karaka.graha)}
                    </th>
                    <td>
                      {vocabulary(translator, 'karakas.signification', karaka.signifies)}
                      {karaka.note && <p className={styles.note}>{karaka.note}</p>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </AssessmentSection>
  );
}
