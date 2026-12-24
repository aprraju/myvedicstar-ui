import { useId } from 'react';

import { CardHead } from '../tone/CardHead';
import styles from './ComingSoonCard.module.css';

/** A section whose AI-based content is not available yet: its title and one line, and no request for its data. */
export function ComingSoonCard({ title, message }: { title: string; message: string }) {
  const titleId = useId();
  return (
    <section className={styles.section} aria-labelledby={titleId}>
      <CardHead id={titleId} title={title} />
      <p className={styles.comingSoon}>{message}</p>
    </section>
  );
}
