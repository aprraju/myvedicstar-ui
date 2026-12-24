import { reasonKey } from '@myvedicstar/kundali-model/reason-text';
import type { MessageKey } from '@myvedicstar/localization';
import { useId } from 'react';

import { useTranslation } from '../../../shared/i18n/I18nProvider';
import { CardHead } from '../tone/CardHead';
import styles from './Dashas.module.css';
import { DashaTimeline } from './DashaTimeline';
import { useDashas } from './useDashas';
import { useDashaSystem } from './useDashaSystem';

/**
 * KUN-09 dasha section: the timeline of the dasha system chosen in Settings (Kundali Settings), named in the heading
 * so the reader always knows which system the dates belong to. The section renders what the server answered for and
 * never falls back to another system's dates — a `chara` response that withholds its timeline is shown as withheld.
 *
 * The `at` instant is deliberately not chosen here: omitting it asks the server for its own now and the response
 * echoes the instant used, which is the only way the highlighted period and the clock the server reasoned about can
 * be guaranteed to agree.
 */
export function DashasSection({ profileId }: Readonly<{ profileId: string }>) {
  const { t } = useTranslation();
  const groupId = useId();
  const system = useDashaSystem();
  const { status, timeline, errorKind, reload } = useDashas(profileId, { system, at: null });

  /** The path's own reason, when the server withheld it. Path values are the response property names. */
  const pathReason = timeline?.unsupported.find((entry) => entry.path === 'PeriodPath')?.reason;

  /**
   * A system whose timeline is empty because the engine withheld it is not an error: the reason code says whether it is
   * "not built", "computed but unproven", or "cannot be known without a birth time", and the section states which.
   */
  const mahadashaReason = timeline?.unsupported.find((entry) => entry.path === 'Mahadashas')?.reason;
  const withheld = status === 'ready' && timeline !== null && timeline.mahadashas.length === 0;

  return (
    <section className={styles.timeline} aria-labelledby={`${groupId}-title`}>
      <CardHead
        id={`${groupId}-title`}
        title={
          system === null
            ? t('kundali.dashas.title')
            : t('kundali.dashas.titleFor', { system: t(`kundali.dashas.system.${system}` as MessageKey) })
        }
      />

      <div role="status" aria-live="polite" className="visually-hidden">
        {status === 'loading' ? t('kundali.dashas.loading') : ''}
      </div>

      {status === 'error' && (
        <div className={styles.state}>
          <p className={styles.help}>{t('kundali.dashas.errorTitle')}</p>
          <p className={styles.unsupported} data-error-kind={errorKind}>
            {t('kundali.dashas.errorBody')}
          </p>
          <button type="button" className={styles.retry} onClick={reload}>
            {t('kundali.dashas.retry')}
          </button>
        </div>
      )}

      {status === 'loading' && (
        <div role="status" className={styles.loadingRegion}>
          <span className="visually-hidden">{t('kundali.dashas.loading')}</span>
        </div>
      )}

      {withheld && mahadashaReason !== undefined && (
        <div data-testid="dashas-withheld">
          <h3 className={styles.subheading}>{t('kundali.dashas.unavailableTitle')}</h3>
          <p className={styles.unsupported} data-reason={mahadashaReason}>
            {t(reasonKey(mahadashaReason))}
          </p>
        </div>
      )}

      {status === 'ready' && timeline && (!withheld || mahadashaReason === undefined) && (
        <DashaTimeline timeline={timeline} failedPath={pathReason} profileId={profileId} />
      )}
    </section>
  );
}
