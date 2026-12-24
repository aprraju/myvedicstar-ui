import {
  isReportSettled,
  reportFailureReasonKey,
  type ReportResponse,
  reportSectionsForVariant,
  type ReportVariant,
} from '@myvedicstar/contracts';
import { useCallback, useEffect, useId, useRef, useState } from 'react';

import { useTranslation } from '../../../shared/i18n/I18nProvider';
import type { DeviceFiles } from '../../../shared/services/services';
import { useServices } from '../../../shared/services/ServicesContext';
import { CardHead } from '../tone/CardHead';
import { CardTone } from '../tone/CardTone';
import type { CardTone as Tone } from '../tone/cardTones';
import styles from './Reports.module.css';

/**
 * The PDF reports offered for an Astro Profile, in menu order. Each is one report variant with every section that
 * variant renders, so the reader picks a report rather than assembling one.
 */
const REPORT_KINDS: readonly ReportVariant[] = ['detailed', 'short'];

/** Each report's card in a colour of its own (tone/cardTones). */
const REPORT_TONE: Record<ReportVariant, Tone> = { detailed: 'transits', short: 'remedies' };

/** How long to wait between reads while a report is still being produced. */
const POLL_INTERVAL_MS = 2000;

type Phase =
  | { kind: 'idle' }
  | { kind: 'working'; variant: ReportVariant }
  | {
      kind: 'ready';
      variant: ReportVariant;
      report: ReportResponse;
      file: Blob;
      url: string;
      fileName: string;
    }
  | { kind: 'failed'; variant: ReportVariant; report: ReportResponse }
  | { kind: 'error'; variant: ReportVariant };

function defaultDelay(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve) => {
    const timer = setTimeout(resolve, ms);
    signal.addEventListener('abort', () => {
      clearTimeout(timer);
      resolve();
    });
  });
}

/**
 * Whether this browser can show a PDF inside the page. iOS and iPadOS browsers draw only the first page of a framed
 * PDF, and a browser that reports no built-in PDF viewer cannot draw one at all; both get a link instead.
 */
function canEmbedPdf(): boolean {
  if (typeof navigator === 'undefined') return false;
  if (navigator.pdfViewerEnabled === false) return false;
  const ios =
    /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.userAgent.includes('Macintosh') && navigator.maxTouchPoints > 1);
  return !ios;
}

/**
 * The Reports page of the Kundali: the PDF reports for one owned Astro Profile. The reader generates a report, reads
 * it in the page and can download it. The PDF is fetched with the reader's sign-in and shown from memory, so it never
 * goes through a link that would work without it.
 */
export function KundaliReports({
  profileId,
  profileName,
  profileRevision,
  delay = defaultDelay,
  embedPdf = canEmbedPdf,
  phone = false,
}: {
  profileId: string;
  profileName: string;
  profileRevision: number | null;
  /** Injectable so tests can settle a running report without waiting on a timer. */
  delay?: (ms: number, signal: AbortSignal) => Promise<void>;
  /** Injectable so tests can exercise the browsers that cannot show a PDF in the page. */
  embedPdf?: () => boolean;
  /** Phones: one Download PDF button once a report is ready, and no embedded viewer. */
  phone?: boolean;
}) {
  const { t } = useTranslation();
  const { api, files } = useServices();
  const headingId = useId();
  const viewerHeadingId = useId();
  const [phase, setPhase] = useState<Phase>({ kind: 'idle' });
  const active = useRef<AbortController | null>(null);
  const objectUrl = useRef<string | null>(null);

  const releaseUrl = useCallback(() => {
    if (objectUrl.current !== null) URL.revokeObjectURL(objectUrl.current);
    objectUrl.current = null;
  }, []);

  useEffect(
    () => () => {
      active.current?.abort();
      releaseUrl();
    },
    [releaseUrl],
  );

  const generate = useCallback(
    async (variant: ReportVariant) => {
      active.current?.abort();
      const controller = new AbortController();
      active.current = controller;
      const { signal } = controller;
      releaseUrl();
      setPhase({ kind: 'working', variant });

      try {
        let report = await api.kundali.createReport(
          profileId,
          { variant, sections: [...reportSectionsForVariant(variant)] },
          { signal },
        );
        while (!isReportSettled(report.status)) {
          await delay(POLL_INTERVAL_MS, signal);
          if (signal.aborted) return;
          report = await api.kundali.report(profileId, report.reportId, { signal });
        }
        if (signal.aborted) return;
        if (report.status === 'failed') {
          setPhase({ kind: 'failed', variant, report });
          return;
        }

        // A fresh read issues a fresh download lease, so a lease that lapsed while the report was produced still works.
        const fresh = await api.kundali.report(profileId, report.reportId, { signal });
        const blob = await api.kundali.downloadReport(fresh, { signal });
        if (signal.aborted) return;
        const file = new Blob([blob], { type: 'application/pdf' });
        const url = URL.createObjectURL(file);
        objectUrl.current = url;
        setPhase({
          kind: 'ready',
          variant,
          report: fresh,
          file,
          url,
          fileName: `kundali-report-${variant === 'detailed' ? 'full' : 'summary'}-r${fresh.revision}.pdf`,
        });
      } catch {
        if (signal.aborted) return;
        setPhase({ kind: 'error', variant });
      }
    },
    [api, delay, profileId, releaseUrl],
  );

  const busy = phase.kind === 'working';

  return (
    <section className={styles.page} aria-labelledby={headingId}>
      <CardHead
        id={headingId}
        title={t('kundali.reports.title')}
        intro={t(phone ? 'kundali.reports.subtitlePhone' : 'kundali.reports.subtitle', { name: profileName })}
      />

      <ul className={styles.list} aria-label={t('kundali.reports.listLabel')}>
        {REPORT_KINDS.map((variant) => {
          const current = phase.kind !== 'idle' && phase.variant === variant;
          return (
            <li key={variant}>
              <CardTone tone={REPORT_TONE[variant]}>
                <div className={styles.card} data-current={current || undefined}>
                  <h3 className={styles.cardTitle}>{t(`kundali.reports.kind.${variant}.title`)}</h3>
                  <p className={styles.cardBody}>{t(`kundali.reports.kind.${variant}.body`)}</p>
                  <button
                    type="button"
                    className={styles.button}
                    disabled={busy}
                    aria-describedby={current && busy ? `${headingId}-progress` : undefined}
                    onClick={() => void generate(variant)}
                  >
                    {current && phase.kind === 'ready'
                      ? t('kundali.reports.regenerate')
                      : t('kundali.reports.generate', { report: t(`kundali.reports.kind.${variant}.title`) })}
                  </button>
                </div>
              </CardTone>
            </li>
          );
        })}
      </ul>

      {phase.kind === 'working' ? (
        <div className={styles.progress} role="status" id={`${headingId}-progress`}>
          <span className={styles.spinner} aria-hidden="true" />
          <span>
            {t('kundali.reports.generating', { report: t(`kundali.reports.kind.${phase.variant}.title`) })}
          </span>
        </div>
      ) : null}

      {phase.kind === 'error' ? (
        <div className={styles.problem} role="alert">
          <p className={styles.problemTitle}>{t('kundali.reports.error.title')}</p>
          <p className={styles.problemBody}>{t('kundali.reports.error.body')}</p>
          <button type="button" className={styles.button} onClick={() => void generate(phase.variant)}>
            {t('kundali.retry')}
          </button>
        </div>
      ) : null}

      {phase.kind === 'failed' ? (
        <div className={styles.problem} role="alert">
          <p className={styles.problemTitle}>{t('kundali.reports.failed.title')}</p>
          {phase.report.failures.map((failure) => (
            <p key={`${failure.section}-${failure.code}`} className={styles.problemBody}>
              {t('kundali.reports.failed.reason', { reason: t(reportFailureReasonKey(failure.code)) })}
            </p>
          ))}
          <button type="button" className={styles.button} onClick={() => void generate(phase.variant)}>
            {t('kundali.retry')}
          </button>
        </div>
      ) : null}

      {phase.kind === 'ready' ? (
        <section className={styles.viewer} aria-labelledby={viewerHeadingId} data-testid="report-viewer">
          <div className={styles.viewerHeader}>
            <h3 className={styles.cardTitle} id={viewerHeadingId}>
              {t(`kundali.reports.kind.${phase.variant}.title`)}
            </h3>
            {files ? (
              <DeviceFileActions files={files} file={phase.file} fileName={phase.fileName} />
            ) : (
              <div className={styles.actions}>
                <a
                  className={`${styles.button} ${styles.buttonPrimary}`}
                  href={phase.url}
                  download={phase.fileName}
                >
                  {t('kundali.reports.download')}
                </a>
                {phone ? null : (
                  <a className={styles.button} href={phase.url} target="_blank" rel="noopener">
                    {t('kundali.reports.openInTab')}
                  </a>
                )}
              </div>
            )}
          </div>
          {profileRevision !== null && phase.report.revision !== profileRevision ? (
            <p className={styles.note}>{t('kundali.reports.stale')}</p>
          ) : null}
          {phone || files ? null : embedPdf() ? (
            <iframe
              className={styles.frame}
              src={phase.url}
              title={t('kundali.reports.viewerTitle', {
                report: t(`kundali.reports.kind.${phase.variant}.title`),
                name: profileName,
              })}
            />
          ) : (
            <p className={styles.note}>{t('kundali.reports.noInlineViewer')}</p>
          )}
        </section>
      ) : null}
    </section>
  );
}

/** The Android and iOS apps: the phone's own PDF viewer and share sheet, which also saves the file. */
function DeviceFileActions({ files, file, fileName }: { files: DeviceFiles; file: Blob; fileName: string }) {
  const { t } = useTranslation();
  const [failed, setFailed] = useState(false);
  const run = (action: 'open' | 'share') => {
    setFailed(false);
    files[action](file, fileName).catch(() => setFailed(true));
  };
  return (
    <div className={styles.actions}>
      <button
        type="button"
        className={`${styles.button} ${styles.buttonPrimary}`}
        onClick={() => run('open')}
      >
        {t('kundali.reports.open')}
      </button>
      <button type="button" className={styles.button} onClick={() => run('share')}>
        {t('kundali.reports.share')}
      </button>
      {failed ? (
        <p className={styles.note} role="alert">
          {t('kundali.reports.openFailed')}
        </p>
      ) : null}
    </div>
  );
}
