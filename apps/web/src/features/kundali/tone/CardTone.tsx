import type { ReactNode } from 'react';

import { Icon } from '../../../shared/components/Icon';
import type { KundaliViewId } from '../navigation/kundaliViews';
import styles from './CardTone.module.css';
import { CARD_ACCENT, type CardTone as Tone, VIEW_ICON } from './cardTones';

/**
 * Gives the cards inside it the colour of one kind of Kundali card (see cardTones). It adds no box of its own
 * (`display: contents`), so the layout around the cards is unchanged. `markOnly` colours only the heading marker, for a
 * sub-section inside a card that is already tinted.
 */
export function CardTone({
  tone,
  markOnly = false,
  children,
}: {
  tone: Tone;
  markOnly?: boolean;
  children: ReactNode;
}) {
  return (
    <div
      className={markOnly ? styles.mark : styles.tone}
      data-card-tone={tone}
      data-accent={CARD_ACCENT[tone]}
    >
      {children}
    </div>
  );
}

/** A Kundali page's menu icon in the colour of its cards. Decorative: the menu item's text names the page. */
export function ViewIcon({ view, size = 18 }: { view: KundaliViewId; size?: number }) {
  const { icon, tone } = VIEW_ICON[view];
  return (
    <span className={styles.icon} data-accent={CARD_ACCENT[tone]} aria-hidden="true">
      <Icon name={icon} size={size} />
    </span>
  );
}
