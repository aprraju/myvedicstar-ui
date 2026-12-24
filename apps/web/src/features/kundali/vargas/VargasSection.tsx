import { type KundaliVargas, shodashvargaValues } from '@myvedicstar/contracts';

import { useTranslation } from '../../../shared/i18n/I18nProvider';
import { ChartView } from '../charts/ChartView';
import { useChartStyle } from '../charts/useChartStyle';
import { CardHead } from '../tone/CardHead';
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
  const [style] = useChartStyle();

  return (
    <section className={styles.section} aria-labelledby="kundali-vargas-heading">
      <CardHead
        id="kundali-vargas-heading"
        title={t('kundali.vargas.title')}
        intro={t('kundali.vargas.intro')}
      />

      <h3 className={styles.subtitle}>{t('kundali.vargas.tableTitle')}</h3>
      <ShodashvargaTable vargas={section.vargas} />

      <h3 className={styles.subtitle}>{t('kundali.vargas.gridTitle')}</h3>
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
