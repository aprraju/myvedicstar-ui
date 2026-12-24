import type { KundaliViewId } from '@myvedicstar/kundali-model/views';
import type { ReactNode } from 'react';

import { Icon } from '../../../shared/components/Icon';
import styles from './CardTone.module.css';
import { CARD_ACCENT, type CardTone as Tone, CardToneContext, VIEW_ICON } from './cardTones';

/**
 * Gives the cards inside it the colour of one kind of Kundali card (see cardTones). It adds no box of its own
 * (`display: contents`), so the layout around the cards is unchanged. `markOnly` colours only a sub-section's heading,
 * inside a card of another kind.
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
      <CardToneContext.Provider value={tone}>{children}</CardToneContext.Provider>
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
