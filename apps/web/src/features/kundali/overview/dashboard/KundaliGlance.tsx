import { type ReactNode, useEffect, useRef } from 'react';

import { useTranslation } from '../../../../shared/i18n/I18nProvider';
import { useDashas } from '../../dashas/useDashas';
import { useDetailsSection } from '../../details/useDetailsSection';
import { usePlanets } from '../../planets/usePlanets';
import { CardTone } from '../../tone/CardTone';
import { GlanceCard } from './GlanceCard';
import styles from './KundaliGlance.module.css';

/**
 * Kundali at a glance on tablets and wide windows. On wide windows it overlaps the page banner, as the day's summary does
 * on the Panchang page, and stays under the site header while any Kundali page scrolls. On tablets (`inFlow`) it scrolls
 * with the page, like everything on the Panchang page; `children` are the tablet's tabs. Its height is published as `--kundali-glance-height` on its parent, so the side menu sticks below it.
 */
export function KundaliGlance({
  profileId,
  inFlow = false,
  children,
}: {
  profileId: string;
  inFlow?: boolean;
  children?: ReactNode;
}) {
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

  useEffect(() => {
    const node = ref.current;
    if (!node || inFlow) return;
    // Whether the card is being held under the site header rather than resting on the banner (CSS cannot tell).
    const update = () => {
      const held = parseFloat(getComputedStyle(node).top);
      node.toggleAttribute('data-stuck', window.scrollY > 0 && node.getBoundingClientRect().top <= held + 1);
    };
    update();
    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    return () => {
      window.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
    };
  }, [inFlow]);

  const failed = [planets, dashas, basic].filter((read) => read.status === 'error');

  return (
    <div className={styles.pinned} data-in-flow={inFlow || undefined} ref={ref}>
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
