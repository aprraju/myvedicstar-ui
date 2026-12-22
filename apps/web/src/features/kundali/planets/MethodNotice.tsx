import type { KundaliPlanets, UnsupportedReason } from '@myvedicstar/contracts';

import { useTranslation, useTranslator } from '../../../shared/i18n/I18nProvider';
import { conventionLabel } from '../conventionLabels';
import { reasonKey } from '../reasonText';
import styles from './Planets.module.css';

/**
 * The reason a fact is missing, as localized text.
 *
 * The server sends codes; this maps them through the catalog. An unknown code renders as a generic sentence instead of
 * the raw identifier, so a new server reason cannot leak an internal token into the interface.
 */
export function ReasonText({ reason }: { reason: UnsupportedReason }) {
  const { t } = useTranslation();
  // One exhaustive map for every section: a reason added to the contract fails compilation until it has text.
  const key = reasonKey(reason);
  return (
    <span className={styles.reason} data-reason={reason}>
      {' — '}
      {t(key)}
    </span>
  );
}

/**
 * The method line for the section.
 *
 * AC2: house and aspect facts may not be shown without naming the method that produced them, and an unsupported method
 * may not be substituted silently. `houseSystem` and `aspectMethod` are required in the contract, so this always has
 * real values to print. The house system and ayanamsa are shown through the shared convention labels (`WholeSign` reads
 * as "whole-sign", `lahiri` as "Lahiri"), which still name the exact convention; any code without a label, and the
 * aspect method, dignity scheme and combustion orb, are shown verbatim so a reading's convention is never hidden.
 */
export function MethodNotice({ section }: { section: KundaliPlanets }) {
  const { t } = useTranslation();
  const translator = useTranslator();
  const conventions = section.conventions;

  return (
    <div className={styles.methods}>
      <p className={styles.methodLine} data-testid="planet-methods">
        {t('kundali.planets.methods', {
          houseSystem: conventionLabel(translator, 'houseSystem', section.houseSystem),
          aspectMethod: section.aspectMethod,
        })}
      </p>
      {conventions && (
        <p className={styles.provenance} data-testid="planet-conventions">
          {t('kundali.planets.conventions', {
            ayanamsa: conventionLabel(translator, 'ayanamsa', conventions.ayanamsa),
            dignityScheme: conventions.dignityScheme,
            combustionOrb: conventions.combustionOrb,
          })}
        </p>
      )}
    </div>
  );
}
