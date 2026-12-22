import {
  isReportSettled,
  type ReportResponse,
  type ReportSection,
  reportSectionsForVariant,
  reportVariantValues,
} from '@myvedicstar/contracts';
import { useId, useState } from 'react';

import { useTranslation } from '../../../shared/i18n/I18nProvider';
import styles from '../Kundali.module.css';
import { reportFreshness, shouldOfferRegenerate } from './reportFreshness';
import { ReportSurface } from './ReportSurface';
import { type ReportPollOptions, useReportPolling } from './useReportPolling';

/**
 * KUN-17 report screen (ui#57).
 *
 * The consumer of `packages/contracts/src/kundali-reports.ts`. Five rules, each traceable to a contract property:
 *
 *  1. **The section checkboxes are rendered FROM `reportSectionsForVariant`**, never from a hand-written list. That
 *     binding is asserted against the server's `KundaliReportSections` by the contract test, so the UI cannot offer a
 *     section the chosen variant does not render (the server answers 400 for one).
 *  2. **Settling is `isReportSettled` only** — the poller owns that decision, and this component reads the state it
 *     reports. A second "is it done?" expression here is exactly the drift the predicate exists to prevent.
 *  3. **Failure text comes from `reportFailureReasonKey`** inside ReportSurface, so an unrecognised code renders the
 *     explicit "unrecognised" sentence. No server string is ever rendered.
 *  4. **Regeneration is offered only for a STALE report**, decided by `reportFreshness` against the profile's current
 *     revision. A current report does not get a button that would produce the file the user already has.
 *  5. **Nothing is cached and no success state precedes the mutation.** The panel shows the server's own report object
 *     or an error; there is no optimistic "ready" and no local copy of a PDF.
 */
export function ReportsPanel({
  profileName,
  profileRevision,
  createReport,
  readReport,
  downloadReport,
  delay,
}: {
  profileName: string;
  /** The profile's current revision, or null while unknown. Drives the stale/current decision, nothing else. */
  profileRevision: number | null;
  /**
   * Fetches and saves the PDF for a ready report. The panel re-reads the report first (a fresh lease) so a link that
   * lapsed while the page sat open still downloads.
   */
  downloadReport?: ((report: ReportResponse & { downloadUrl: string }) => Promise<void>) | undefined;
  /** Passed through to the poller; present so tests can settle a poll without waiting on a timer. */
  delay?: ((ms: number, signal: AbortSignal) => Promise<void>) | undefined;
} & Pick<ReportPollOptions, 'createReport' | 'readReport'>) {
  const { t } = useTranslation();
  const headingId = useId();
  const variantName = useId();

  const [variant, setVariant] = useState<ReportResponse['variant']>('short');
  // Every section the variant renders is selected by default. The user deselects what they do not want, which is the
  // only direction that cannot silently omit a section they expected.
  const [sections, setSections] = useState<readonly ReportSection[]>([...reportSectionsForVariant('short')]);
  const [downloadState, setDownloadState] = useState<'idle' | 'downloading' | 'failed'>('idle');

  const chooseVariant = (next: ReportResponse['variant']) => {
    setVariant(next);
    setSections([...reportSectionsForVariant(next)]);
  };

  const download = downloadReport
    ? (ready: ReportResponse & { downloadUrl: string }) => {
        setDownloadState('downloading');
        downloadReport(ready).then(
          () => setDownloadState('idle'),
          () => setDownloadState('failed'),
        );
      }
    : undefined;

  // Injected rather than read inside the surface, following #158's rule that expiry is an input. It is captured when the
  // report arrives, not on every render: a ticking clock would re-decide "expired" mid-interaction.
  const [reportNow, setReportNow] = useState<Date>(() => new Date());

  const poll = useReportPolling({ createReport, readReport, delay });
  const report = poll.report;
  const freshness = report ? reportFreshness(report, profileRevision) : null;

  const start = (input: { variant: ReportResponse['variant']; sections: readonly ReportSection[] }) => {
    setReportNow(new Date());
    poll.request(input);
  };

  const toggleSection = (section: ReportSection) => {
    setSections((current) =>
      current.includes(section) ? current.filter((id) => id !== section) : [...current, section],
    );
  };

  return (
    <section className={styles.section} aria-labelledby={headingId}>
      <h2 className={styles.sectionTitle} id={headingId}>
        {t('kundali.reports.title')}
      </h2>
      <p className={styles.subtitle}>{t('kundali.reports.subtitle', { name: profileName })}</p>

      <fieldset className={styles.fieldset}>
        <legend className={styles.legend}>{t('kundali.reports.variantLegend')}</legend>
        {reportVariantValues.map((value) => (
          <label key={value} className={styles.modeOption}>
            <input
              type="radio"
              name={variantName}
              value={value}
              checked={variant === value}
              onChange={() => chooseVariant(value)}
            />
            <span>{t(`kundali.reports.variant.${value}`)}</span>
          </label>
        ))}
      </fieldset>
      <p className={styles.hint}>{t('kundali.reports.variantHint')}</p>

      <fieldset className={styles.fieldset}>
        <legend className={styles.legend}>{t('kundali.reports.sections.legend')}</legend>
        {/* Rendered from the contract's per-variant binding, so a section the variant cannot render is never offered. */}
        {reportSectionsForVariant(variant).map((section) => (
          <label key={section} className={styles.modeOption}>
            <input
              type="checkbox"
              checked={sections.includes(section)}
              onChange={() => toggleSection(section)}
            />
            <span>{t(`kundali.reports.section.${section}`)}</span>
          </label>
        ))}
      </fieldset>

      <button
        type="button"
        className={styles.button}
        disabled={sections.length === 0 || poll.status === 'requesting' || poll.status === 'polling'}
        onClick={() => start({ variant, sections })}
      >
        {t('kundali.reports.generate')}
      </button>
      {sections.length === 0 && <p className={styles.hint}>{t('kundali.reports.sections.noneSelected')}</p>}

      {/* The payload has not arrived yet. Not an error, and deliberately not worded as one. */}
      {poll.status === 'requesting' && <p className={styles.hint}>{t('kundali.reports.requesting')}</p>}

      {poll.status === 'error' ? (
        <div className={styles.unavailable} role="alert">
          <p className={styles.unavailableBody}>{t('kundali.reports.requestFailed')}</p>
          <button type="button" className={styles.button} onClick={poll.reload}>
            {t('kundali.retry')}
          </button>
        </div>
      ) : null}

      {report && !isReportSettled(report.status) ? (
        <p className={styles.hint} aria-live="polite">
          {t(`kundali.reports.status.${report.status}`)}
        </p>
      ) : null}

      {report && isReportSettled(report.status) ? (
        <section
          // A ready report is a result, not a caution: only a failed or stale one is drawn in the caution style.
          className={
            report.status === 'ready' && freshness?.kind !== 'stale'
              ? styles.reportResult
              : styles.unavailable
          }
          data-testid="report-result"
          aria-labelledby={`${headingId}-result`}
        >
          <h3 className={styles.unavailableTitle} id={`${headingId}-result`}>
            {t(`kundali.reports.status.${report.status}`)}
          </h3>

          {freshness?.kind === 'stale' ? (
            <>
              <p className={styles.unavailableBody}>
                {t('kundali.reports.stale.body', {
                  reportRevision: freshness.reportRevision,
                  profileRevision: freshness.profileRevision,
                })}
              </p>
              {shouldOfferRegenerate(freshness) && (
                <button type="button" className={styles.button} onClick={() => start({ variant, sections })}>
                  {t('kundali.reports.stale.regenerate')}
                </button>
              )}
            </>
          ) : null}

          {/* The produced report — status, sections, download availability AND expiry — is drawn by ReportSurface
              (merged #158), not here. One renderer per fact: this component owns request, progress and the revision
              decision, and hands the settled payload over. Duplicating the download logic here would be the second
              opinion that #158's expiry rule exists to prevent. */}
          <ReportSurface
            report={report}
            profileName={profileName}
            now={reportNow}
            onDownload={download}
            downloadState={downloadState}
          />
        </section>
      ) : null}
    </section>
  );
}
