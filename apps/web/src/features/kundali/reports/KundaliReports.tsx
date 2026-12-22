import type { ReportResponse } from '@myvedicstar/contracts';
import { useCallback } from 'react';

import { useServices } from '../../../shared/services/ServicesContext';
import { ReportsPanel } from './ReportsPanel';

/** Hands a downloaded file to the browser as a save, then releases the object URL. */
export function saveBlob(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  try {
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = fileName;
    anchor.rel = 'noopener';
    document.body.append(anchor);
    anchor.click();
    anchor.remove();
  } finally {
    // Deferred so the navigation the click started can read the URL before it is revoked.
    setTimeout(() => URL.revokeObjectURL(url), 0);
  }
}

/**
 * KUN-17 reports for one owned Astro Profile, wired to the Star API. Nothing is cached: a report is the server's
 * object, read fresh, and the PDF is fetched only when the user asks for it.
 */
export function KundaliReports({
  profileId,
  profileName,
  profileRevision,
  save = saveBlob,
}: {
  profileId: string;
  profileName: string;
  profileRevision: number | null;
  /** Injectable so tests can observe the saved file without a browser download. */
  save?: (blob: Blob, fileName: string) => void;
}) {
  const { api } = useServices();

  const createReport = useCallback(
    (input: { variant: ReportResponse['variant']; sections: readonly string[] }, signal: AbortSignal) =>
      api.kundali.createReport(
        profileId,
        { variant: input.variant, sections: [...input.sections] as ReportResponse['sections'] },
        { signal },
      ),
    [api, profileId],
  );

  const readReport = useCallback(
    (reportId: string, signal: AbortSignal) => api.kundali.report(profileId, reportId, { signal }),
    [api, profileId],
  );

  const downloadReport = useCallback(
    async (report: ReportResponse & { downloadUrl: string }) => {
      // A fresh read issues a fresh lease, so a link that lapsed while the page was open still downloads.
      const fresh = await api.kundali.report(profileId, report.reportId);
      const blob = await api.kundali.downloadReport(fresh);
      save(blob, `kundali-report-${fresh.variant}-r${fresh.revision}.pdf`);
    },
    [api, profileId, save],
  );

  return (
    <ReportsPanel
      profileName={profileName}
      profileRevision={profileRevision}
      createReport={createReport}
      readReport={readReport}
      downloadReport={downloadReport}
    />
  );
}
