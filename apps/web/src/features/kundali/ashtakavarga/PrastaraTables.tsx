import type { AshtakavargaContributor, Prastara } from '@myvedicstar/contracts';
import type { AshtakavargaValues } from '@myvedicstar/kundali-model/ashtakavarga-values';

import { useTranslation } from '../../../shared/i18n/I18nProvider';
import styles from './Ashtakavarga.module.css';

/**
 * Prastharashtakavarga: for each planet, which contributor (the seven grahas and the Lagna) gives it a bindu in which
 * sign. One collapsible table per planet so the page stays light; the bottom row is the planet's Bhinnashtakavarga,
 * taken from the payload (the schema has already checked that the columns add up to it).
 */
export function PrastaraTables({
  prastara,
  values,
}: {
  prastara: readonly Prastara[];
  values: AshtakavargaValues;
}) {
  const { t } = useTranslation();
  const contributorLabel = (contributor: AshtakavargaContributor) =>
    contributor === 'ascendant'
      ? t('kundali.ashtakavarga.ascendant')
      : t(`kundali.ashtakavarga.planet.${contributor}`);

  return (
    <section className={styles.prastara} aria-labelledby="ashtakavarga-prastara-heading">
      <h3 id="ashtakavarga-prastara-heading" className={styles.subheading}>
        {t('kundali.ashtakavarga.prastaraTitle')}
      </h3>
      <p className={styles.weakNote}>{t('kundali.ashtakavarga.prastaraIntro')}</p>
      {prastara.map((matrix) => {
        const planet = t(`kundali.ashtakavarga.planet.${matrix.planet}`);
        return (
          <details
            key={matrix.planet}
            className={styles.prastaraItem}
            data-testid={`prastara-${matrix.planet}`}
          >
            <summary>
              {t('kundali.ashtakavarga.prastaraSummary', { planet, total: values.perPlanet[matrix.planet] })}
            </summary>
            <p id={`prastara-caption-${matrix.planet}`} className={styles.caption}>
              {t('kundali.ashtakavarga.prastaraCaption', { planet })}
            </p>
            <div
              className={styles.tableWrap}
              tabIndex={0}
              role="region"
              aria-labelledby={`prastara-caption-${matrix.planet}`}
            >
              <table className={styles.table} aria-labelledby={`prastara-caption-${matrix.planet}`}>
                <thead>
                  <tr>
                    <th scope="col">{t('kundali.ashtakavarga.contributor')}</th>
                    {values.signs.map((sign) => (
                      <th scope="col" key={sign} title={t(`kundali.ashtakavarga.sign.${sign}`)}>
                        {t(`kundali.ashtakavarga.signAbbr.${sign}`)}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {matrix.contributors.map((row) => (
                    <tr key={row.contributor}>
                      <th scope="row">{contributorLabel(row.contributor)}</th>
                      {row.bindus.map((bindu, index) => (
                        <td key={values.signs[index]}>{bindu === 1 ? '1' : '·'}</td>
                      ))}
                    </tr>
                  ))}
                  <tr className={styles.totalRow}>
                    <th scope="row">{t('kundali.ashtakavarga.bhinnaRow')}</th>
                    {(values.bhinna[matrix.planet] ?? []).map((bindu, index) => (
                      <td key={values.signs[index]}>{bindu}</td>
                    ))}
                  </tr>
                </tbody>
              </table>
            </div>
          </details>
        );
      })}
    </section>
  );
}
