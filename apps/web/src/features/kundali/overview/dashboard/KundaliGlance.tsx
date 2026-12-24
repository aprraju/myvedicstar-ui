import { type ReactNode, useEffect, useRef } from 'react';

import { useTranslation } from '../../../../shared/i18n/I18nProvider';
import { useDashas } from '../../dashas/useDashas';
import { useDetailsSection } from '../../details/useDetailsSection';
import { usePlanets } from '../../planets/usePlanets';
import { CardTone } from '../../tone/CardTone';
import { GlanceCard } from './GlanceCard';
import styles from './KundaliGlance.module.css';

/**
 * Kundali at a glance on tablets and wide windows: overlapping the page banner, as the day's summary does on the
 * Panchang page, and kept under the site header while any Kundali page scrolls. `children` (the tablet's tabs) stay in
 * view with it. Its height is published as `--kundali-glance-height` on its parent, so the side menu sticks below it.
 */
export function KundaliGlance({ profileId, children }: { profileId: string; children?: ReactNode }) {
  const { t } = useTranslation();
  const planets = usePlanets(profileId);
  const dashas = useDashas(profileId, { system: 'vimshottari', at: null });
  const basic = useDetailsSection('basic', profileId, (api, id, signal) =>
    api.kundali.basicDetails(id, { signal }),
  );
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const node = ref.current;
    const parent = node?.parentElement;
    if (!node || !parent) return;
    const measure = () =>
      parent.style.setProperty('--kundali-glance-height', `${node.getBoundingClientRect().height}px`);
    measure();
    const observer = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(measure);
    observer?.observe(node);
    return () => observer?.disconnect();
  }, []);

  const failed = [planets, dashas, basic].filter((read) => read.status === 'error');

  return (
    <div className={styles.pinned} ref={ref}>
      <CardTone tone="keyFacts">
        <GlanceCard
          planets={planets.section}
          dashas={dashas.timeline}
          birth={basic.data?.birth ?? null}
          loading={{
            planets: planets.status === 'loading',
            dashas: dashas.status === 'loading',
            birth: basic.status === 'loading',
          }}
          action={
            failed.length > 0 && (
              <button
                type="button"
                className={styles.retry}
                onClick={() => failed.forEach((read) => read.reload())}
              >
                {t('kundali.retry')}
              </button>
            )
          }
        />
      </CardTone>
      {children}
    </div>
  );
}
