import { type ChartStyle, type KundaliVargas, shodashvargaValues } from '@myvedicstar/contracts';
import { useState } from 'react';

import { useTranslation } from '../../../shared/i18n/I18nProvider';
import { ChartStyleSwitch } from '../charts/ChartStyleSwitch';
import { ChartView } from '../charts/ChartView';
import { LazyMount } from './LazyMount';
import { ShodashvargaTable } from './ShodashvargaTable';
import styles from './Vargas.module.css';

type Varga = (typeof shodashvargaValues)[number];
const isVarga = (value: string): value is Varga => (shodashvargaValues as readonly string[]).includes(value);

/**
 * The Shodashvarga page body: the planet-by-varga table first (the whole set at a glance), then the sixteen charts,
 * each drawn only as it scrolls near the viewport. Every chart keeps its own precision, so the provisional D60 is
 * flagged on its own card while the others are drawn as definitive.
 */
export function VargasSection({ section }: { section: KundaliVargas }) {
  const { t } = useTranslation();
  const [style, setStyle] = useState<ChartStyle>('north-indian');

  return (
    <section className={styles.section} aria-labelledby="kundali-vargas-heading">
      <h2 className={styles.title} id="kundali-vargas-heading">
        {t('kundali.vargas.title')}
      </h2>
      <p className={styles.intro}>{t('kundali.vargas.intro')}</p>

      <h3 className={styles.subtitle}>{t('kundali.vargas.tableTitle')}</h3>
      <ShodashvargaTable vargas={section.vargas} />

      <h3 className={styles.subtitle}>{t('kundali.vargas.gridTitle')}</h3>
      <ChartStyleSwitch style={style} onChange={setStyle} name="varga-chart-style" />
      <ul className={styles.grid}>
        {section.vargas.map((varga) => (
          <li key={varga.divisional} className={styles.gridItem} data-testid={`varga-${varga.divisional}`}>
            <LazyMount minBlockSize="20rem">
              <ChartView
                response={varga}
                style={style}
                compact
                title={t('kundali.vargas.chartTitle', { varga: varga.divisional, name: varga.method })}
                {...(isVarga(varga.divisional)
                  ? { subtitle: t(`kundali.vargas.area.${varga.divisional}`) }
                  : {})}
              />
            </LazyMount>
          </li>
        ))}
      </ul>
    </section>
  );
}
