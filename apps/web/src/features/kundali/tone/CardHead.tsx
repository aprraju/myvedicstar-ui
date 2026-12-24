import { type ReactNode, useContext } from 'react';

import { Icon } from '../../../shared/components/Icon';
import styles from './Card.module.css';
import { CARD_ICON, CardToneContext } from './cardTones';

/**
 * The header band of a Kundali card, as on the Panchang page: the icon and colour of the card's kind (CardTone), its
 * title and one line about it. Goes first inside an element that composes `.card` (Card.module.css).
 */
export function CardHead({
  id,
  title,
  intro,
  action,
  icon = true,
}: {
  id: string;
  title: ReactNode;
  intro?: ReactNode;
  action?: ReactNode;
  /** False for a title without the kind's icon. */
  icon?: boolean;
}) {
  const tone = useContext(CardToneContext);
  return (
    <div className={styles.head}>
      {icon && tone && (
        <span className={styles.icon} aria-hidden="true">
          <Icon name={CARD_ICON[tone]} size={18} />
        </span>
      )}
      <div className={styles.text}>
        <h2 className={styles.title} id={id}>
          {title}
        </h2>
        {intro && <p className={styles.intro}>{intro}</p>}
      </div>
      {action}
    </div>
  );
}
