import type { KundaliFriendship, KundaliGrahaRelation } from '@myvedicstar/contracts';

import { useTranslation, useTranslator } from '../../../shared/i18n/I18nProvider';
import { AssessmentSection } from '../assessment/AssessmentSection';
import styles from './Details.module.css';
import { detailsReason, grahaName, vocabulary } from './detailsText';

type Kind = 'natural' | 'temporal' | 'compound';
const KINDS: readonly Kind[] = ['natural', 'temporal', 'compound'];

/** Emphasis per relationship; neutral carries none. */
const RELATION_CLASS: Partial<Record<string, string>> = {
  'great-friend': styles.relationGreatFriend,
  friend: styles.relationFriend,
  enemy: styles.relationEnemy,
  'great-enemy': styles.relationGreatEnemy,
};

/**
 * Planetary friendship as three 7x7 matrices: row = the planet, column = the planet it regards. The temporal and
 * compound matrices exist only with positions; a pair without them shows the reason rather than a guess.
 */
export function FriendshipSection({ section }: { section: KundaliFriendship }) {
  const { t } = useTranslation();
  const translator = useTranslator();
  const lookup = new Map<string, KundaliGrahaRelation>(
    section.relations.map((relation) => [`${relation.graha}|${relation.towards}`, relation]),
  );
  const planet = (name: string) => grahaName(translator, name);

  return (
    <AssessmentSection
      state={{ availability: 'computed' }}
      titleId="kundali-friendship-heading"
      title={t('kundali.details.friendship.title')}
      intro={t('kundali.details.friendship.intro')}
      footer={
        <p className={styles.note}>{t('kundali.details.rulesVersion', { version: section.rulesVersion })}</p>
      }
    >
      {() => (
        <>
          {KINDS.map((kind) => {
            const kindLabel = t(`kundali.details.friendship.${kind}`);
            return (
              <div className={styles.tableWrap} key={kind}>
                <table className={styles.table}>
                  <caption className={styles.caption}>
                    {t('kundali.details.friendship.tableLabel', { kind: kindLabel })}
                  </caption>
                  <thead>
                    <tr>
                      <td />
                      {section.grahas.map((graha) => (
                        <th scope="col" key={graha}>
                          {planet(graha)}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {section.grahas.map((row) => (
                      <tr key={row}>
                        <th scope="row" className={styles.rowHeader}>
                          {planet(row)}
                        </th>
                        {section.grahas.map((column) => {
                          if (row === column)
                            return (
                              <td key={column} className={styles.diagonal} aria-label="—">
                                —
                              </td>
                            );
                          const value = lookup.get(`${row}|${column}`)?.[kind] ?? null;
                          return (
                            <td key={column} className={value ? RELATION_CLASS[value] : undefined}>
                              {value === null
                                ? t('kundali.details.notAvailable')
                                : vocabulary(translator, 'friendship.relation', value)}
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            );
          })}
          {section.unsupported.length > 0 && (
            <ul className={styles.withheld}>
              {section.unsupported.map((entry) => (
                <li key={entry.path}>
                  {entry.path}: {detailsReason(translator, entry.reason)}
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </AssessmentSection>
  );
}
