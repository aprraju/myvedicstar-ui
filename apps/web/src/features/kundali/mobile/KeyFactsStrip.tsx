import { Icon } from '../../../shared/components/Icon';
import { useTranslation } from '../../../shared/i18n/I18nProvider';
import { useDashas } from '../dashas/useDashas';
import { KEY_FACT_ICON } from '../overview/dashboard/keyFactIcons';
import { usePlanets } from '../planets/usePlanets';
import styles from './KundaliMobile.module.css';

/**
 * The four facts a phone reader looks for first, under the profile name: Lagna, the Moon's sign (Rashi), the Moon's
 * nakshatra and pada, and the running Vimshottari maha › antar dasha. The same planets and dashas reads as the
 * overview (one cache entry each); a fact the server did not send is shown as not available, never guessed. Styled as
 * the Find a Good Time search card (activity, birth star, date range): one tinted card, an icon beside each fact.
 */
export function KeyFactsStrip({ profileId }: { profileId: string }) {
  const { t } = useTranslation();
  const planets = usePlanets(profileId);
  const dashas = useDashas(profileId, { system: 'vimshottari', at: null });
  const lagna = planets.section?.ascendant;
  const moon = planets.section?.planets.find((row) => row.planet === 'moon');
  const [maha, antar] = dashas.timeline?.periodPath ?? [];

  const pending = (status: 'loading' | 'ready' | 'error') => (status === 'loading' ? '…' : undefined);
  const facts: [
    key: keyof typeof KEY_FACT_ICON,
    term: string,
    value: string | undefined,
    fallback: string | undefined,
  ][] = [
    ['lagna', t('kundali.mobile.facts.lagna'), lagna?.sign, pending(planets.status)],
    ['rashi', t('kundali.mobile.facts.rashi'), moon?.sign, pending(planets.status)],
    [
      'nakshatra',
      t('kundali.mobile.facts.nakshatra'),
      moon?.nakshatra === undefined
        ? undefined
        : moon.pada === undefined
          ? moon.nakshatra
          : t('kundali.mobile.facts.nakshatraPada', { nakshatra: moon.nakshatra, pada: moon.pada }),
      pending(planets.status),
    ],
    [
      'dasha',
      t('kundali.mobile.facts.dasha'),
      maha === undefined
        ? undefined
        : antar === undefined
          ? maha.lord
          : t('kundali.mobile.facts.dashaPair', { maha: maha.lord, antar: antar.lord }),
      pending(dashas.status),
    ],
  ];

  return (
    <div
      role="group"
      aria-label={t('kundali.mobile.facts.label')}
      data-testid="kundali-key-facts"
      className={styles.factsCard}
    >
      <dl className={styles.facts}>
        {facts.map(([key, term, value, fallback]) => (
          <div key={key} data-fact={key}>
            <Icon name={KEY_FACT_ICON[key]} size={22} />
            <dt>{term}</dt>
            <dd className={styles.factValue}>
              {value ?? (
                <span className={styles.muted}>{fallback ?? t('kundali.dashboard.notAvailable')}</span>
              )}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
