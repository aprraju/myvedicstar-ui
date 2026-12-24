import type { InterpretationReason } from '@myvedicstar/contracts';

import { useTranslation } from '../../../shared/i18n/I18nProvider';
import kundaliStyles from '../Kundali.module.css';
import { CardHead } from '../tone/CardHead';
import styles from './Interpretations.module.css';
import { type DomainRequest, type DomainView, narratorIsOff, toDomainView } from './sections';

/**
 * KUN-14 evidence-based interpretations.
 *
 * Rules carried from earlier Kundali work:
 *
 *  1. **The label comes first.** Everything below an interpretation is traditional and informational, so the label is
 *     rendered before any reading: a reader cannot reach the text without having met it.
 *  2. **Every domain stands alone.** Each domain is its own request and renders as soon as it is answered; one failed
 *     or slow domain never blanks the others.
 *  3. **Pending, refused and failed are different facts** and read differently: "still being prepared", "not enabled
 *     on this service yet" / "withheld because ...", and "could not be loaded".
 *  4. **Switched off is said once, honestly.** When the server reports every domain as `ai-disabled` (production
 *     today: no narrator is configured), the section states that interpretations are not enabled yet instead of
 *     pretending something is loading or broken.
 */
export function InterpretationsPanel({
  profileName,
  requests,
  onRetry,
}: {
  profileName: string;
  /** One entry per domain, in contract order. */
  requests: readonly DomainRequest[];
  /** Re-asks for the domains whose request failed. */
  onRetry?: (() => void) | undefined;
}) {
  const { t } = useTranslation();
  const views = requests.map(toDomainView);
  const anyFailed = views.some((view) => view.status === 'failed');

  return (
    <section className={styles.section} aria-labelledby="kundali-interpretations-heading">
      <CardHead
        id="kundali-interpretations-heading"
        title={t('kundali.interpretations.title')}
        intro={t('kundali.interpretations.subtitle', { name: profileName })}
      />

      {/* The label is part of the section, not per-interpretation: it applies to every reading below it. */}
      <p className={styles.label}>{t('kundali.interpretations.traditionalLabel')}</p>

      {narratorIsOff(views) && (
        <section className={styles.unavailable} aria-labelledby="kundali-interpretations-unavailable">
          <h3 className={styles.unavailableTitle} id="kundali-interpretations-unavailable">
            {t('kundali.interpretations.notAvailableTitle')}
          </h3>
          <p className={styles.unavailableBody}>{t('kundali.interpretations.notAvailableBody')}</p>
        </section>
      )}

      <ul className={styles.domains}>
        {views.map((view) => (
          <li key={view.domain} className={styles.domain}>
            <DomainSection view={view} />
          </li>
        ))}
      </ul>

      {anyFailed && onRetry && (
        <button type="button" className={kundaliStyles.button} onClick={onRetry}>
          {t('kundali.retry')}
        </button>
      )}
    </section>
  );
}

/**
 * One domain. `aria-labelledby` points at the domain's own heading so "Career: not enabled yet" is announced as a
 * unit, rather than leaving a reader to guess which domain a bare status sentence belongs to.
 */
function DomainSection({ view }: { view: DomainView }) {
  const { t } = useTranslation();
  const headingId = `kundali-interpretation-${view.domain}`;
  const domainName = t(`kundali.interpretations.domain.${view.domain}`);

  return (
    <section
      className={styles.domainSection}
      aria-labelledby={headingId}
      aria-busy={view.status === 'pending' ? true : undefined}
      data-status={view.status}
      data-domain={view.domain}
    >
      <h3 className={styles.domainTitle} id={headingId}>
        {domainName}
      </h3>
      {view.status === 'ready' && (
        <>
          <p className={styles.text}>{view.text}</p>
          {view.factors.length > 0 && (
            <div className={styles.factors}>
              <p className={styles.factorsTitle}>{t('kundali.interpretations.factorsTitle')}</p>
              <ul className={styles.factorList}>
                {view.factors.map((factor) => (
                  <li key={factor.id} className={styles.factor}>
                    {factor.description || factor.id}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </>
      )}
      {view.status === 'pending' && (
        <p className={styles.pending}>{t('kundali.interpretations.pending', { domain: domainName })}</p>
      )}
      {view.status === 'not-enabled' && (
        <p className={styles.absent}>{t('kundali.interpretations.notEnabled', { domain: domainName })}</p>
      )}
      {(view.status === 'withheld' || view.status === 'unavailable') && (
        <p className={styles.absent}>
          {t(`kundali.interpretations.${view.status}`, { reason: t(reasonKey(view.reason)) })}
        </p>
      )}
      {view.status === 'failed' && (
        <p className={styles.failed}>{t('kundali.interpretations.failedNeutral', { domain: domainName })}</p>
      )}
      {view.status === 'absent' && <p className={styles.absent}>{t('kundali.interpretations.absent')}</p>}
    </section>
  );
}

function reasonKey(reason: InterpretationReason | 'unrecognised') {
  return `kundali.interpretations.reason.${reason}` as const;
}
