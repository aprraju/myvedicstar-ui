import type { Sign } from '@myvedicstar/contracts';
import type { AshtakavargaValues } from '@myvedicstar/kundali-model/ashtakavarga-values';
import { layoutFor } from '@myvedicstar/kundali-model/chart-layout';

import { useTranslation } from '../../../shared/i18n/I18nProvider';
import styles from './Ashtakavarga.module.css';

/**
 * Sarvashtakavarga drawn on a sign-fixed (South Indian) chart: each sign carries its bindu total in a badge. A badge
 * is marked weak only when the SERVER lists the sign in `weakSigns` - the threshold is rule-set knowledge, never a
 * client constant - and the state is said in words (title and the table), not by colour alone.
 */
const BADGE_CLASS = {
  strong: styles.badgeStrong,
  weak: styles.badgeWeak,
  neutral: styles.badgeNeutral,
} as const;

export function SarvaChart({ values }: { values: AshtakavargaValues }) {
  const { t } = useTranslation();
  const weak = new Set<Sign>(values.weakSigns);
  const hasThreshold = values.weakSigns.length > 0 || values.strongThresholdKnown;

  return (
    <figure className={styles.sarvaFigure}>
      <figcaption className={styles.heatCaption}>{t('kundali.ashtakavarga.sarvaChartCaption')}</figcaption>
      <svg viewBox="0 0 100 100" className={styles.sarvaSvg} role="img" aria-hidden="true">
        <rect x="0" y="0" width="100" height="100" className={styles.sarvaFrame} />
        {layoutFor('south-indian').map((cell) => {
          const sign = values.signs[cell.house - 1];
          const total = values.sarva[cell.house - 1];
          if (!sign || total === undefined) return null;
          const state = !hasThreshold ? 'neutral' : weak.has(sign) ? 'weak' : 'strong';
          return (
            <g key={sign} data-sign={sign} data-state={state}>
              <polygon points={cell.points} className={styles.sarvaCell} />
              <text x={cell.x} y={cell.y - 5} textAnchor="middle" className={styles.sarvaSign}>
                {t(`kundali.ashtakavarga.signAbbr.${sign}`)}
              </text>
              <circle cx={cell.x} cy={cell.y + 2} r="5" className={BADGE_CLASS[state]} />
              <text x={cell.x} y={cell.y + 3.6} textAnchor="middle" className={styles.badgeText}>
                {total}
              </text>
            </g>
          );
        })}
      </svg>
      {hasThreshold && (
        <p className={styles.sarvaLegend}>
          <span className={styles.legendStrong}>{t('kundali.ashtakavarga.strongBadge')}</span>{' '}
          <span className={styles.legendWeak}>{t('kundali.ashtakavarga.weakBadge')}</span>
        </p>
      )}
    </figure>
  );
}
