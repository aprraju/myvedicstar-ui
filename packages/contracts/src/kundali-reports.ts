import { z } from 'zod';

/**
 * KUN-17 report contract bindings (api#57, UI half).
 *
 * Bound field-by-field to the report contract that has actually landed in aprraju/myvedicstar
 * (`src/MyVedicStar.Kundali.Shared/KundaliContracts.cs`, `src/MyVedicStar.Kundali.Api/Contracts/KundaliContracts.cs`,
 * commit 340a6c0 and later). Every name and every closed set below exists in the C# records — the section ids are
 * `KundaliSections.All` (server order), the failure codes are `KundaliReportFailureCodes.All` (six codes, no
 * additions) and a failure is `{ section, code, detail }` as `KundaliReportFailureResponse` serialises it. Nothing here is invented from the #27 refinement, and where the
 * C# shape differs from what the refinement asked for, the difference is recorded in the PR rather than smoothed over.
 *
 * The four UI gaps this module closes are the four that would otherwise let the client drift silently:
 *
 *  1. **Status has no catch-all.** `queued | running | ready | failed` is exhaustive, so a status the client does not
 *     know is a PARSE ERROR rather than a string that falls through to a generic branch. A server that adds a state
 *     must be met with a client change, not with a shrug.
 *  2. **Failure reasons are a closed catalogue with a render mapping.** A reason outside the published catalogue is
 *     still representable — the C# side made the same ruling in api#132, where `Unrecognised` carries the original
 *     code — but it renders as an explicit "unrecognised" message, never as raw server text.
 *  3. **Section ids are one fixed const list used by BOTH the request and the render path.** A typo is a compile error,
 *     not a silently empty tab. The list matches the published `reportSections` on the capabilities response.
 *  4. **Revision is carried on POST and GET**, so a completed report is `freshnessOf`-comparable and the UI can tell
 *     "regenerate" from "up to date" without guessing.
 */

/**
 * Report variants. They differ in WHICH sections they render (`KundaliReportSections` on the server): see
 * `reportSectionsForVariant`. The server refuses (400) a section the chosen variant does not render.
 */
export const reportVariantValues = ['short', 'detailed'] as const;
export const reportVariantSchema = z.enum(reportVariantValues);
export type ReportVariant = z.infer<typeof reportVariantSchema>;

/**
 * Report lifecycle — exhaustive, with NO catch-all member.
 *
 * There is deliberately no `stale` member, and that mirrors the server: a report built from a superseded revision is
 * not a distinct state, it is a report whose `revision` no longer equals the profile's. Adding one here would make the
 * same fact expressible two ways and neither authoritative. `isReportSettled` is the single place that decides when
 * polling stops.
 */
export const reportStatusValues = ['queued', 'running', 'ready', 'failed'] as const;
export const reportStatusSchema = z.enum(reportStatusValues);
export type ReportStatus = z.infer<typeof reportStatusSchema>;

/** True once generation is finished, successfully or not — the condition a poller waits for. */
export function isReportSettled(status: ReportStatus): boolean {
  return status === 'ready' || status === 'failed';
}

/** True while a poll is still productive. The complement of `isReportSettled`, stated so call sites read as intent. */
export function isReportInProgress(status: ReportStatus): boolean {
  return !isReportSettled(status);
}

/**
 * The closed set of section ids a report may request.
 *
 * One const list, used by the request payload and by the render path, so the two cannot disagree: a section id that is
 * not in this tuple cannot be sent AND cannot be rendered, and a typo fails compilation instead of producing a tab that
 * is silently empty. The tuple is bound to the server's published `reportSections` (capabilities response) — see
 * `reportSectionsDisagreeing`, which is what makes a server-side addition a visible failure rather than a quiet drift.
 */
export const reportSectionValues = [
  'overview',
  'charts',
  'planets',
  'dashas',
  'yogas',
  'ashtakavarga',
  'bala',
  'transits',
  'interpretations',
] as const;
export const reportSectionSchema = z.enum(reportSectionValues);
export type ReportSection = z.infer<typeof reportSectionSchema>;

/**
 * Failure codes the report surface can render: exactly `KundaliReportFailureCodes.All` in the Star API
 * (`src/MyVedicStar.Kundali.Shared/KundaliContracts.cs`). These — not the calculation `KundaliFailureReasons` this file
 * bound before — are what a report's `failures[].code` carries; the earlier binding named a vocabulary the report route
 * never emits, so every real failure rendered as "unrecognised".
 */
export const reportFailureReasonValues = [
  'generation-failed',
  'source-stale',
  'profile-deleted',
  'renderer-unavailable',
  'section-empty',
  'section-unsupported',
] as const;
export const reportFailureReasonSchema = z.enum(reportFailureReasonValues);
export type ReportFailureReason = z.infer<typeof reportFailureReasonSchema>;

/**
 * The failure entry as the API sends it: `{ section, code, detail }` (`KundaliReportFailureResponse`).
 *
 * - `section` names WHAT was being produced — a section id, or the empty string for a whole-report failure.
 * - `code` is a plain string on the wire and stays one here: an unknown code renders EXPLICITLY (see
 *   `reportFailureReasonKey`) rather than rejecting the whole report.
 * - `detail` is diagnostic text the server documents as never rendered. It is parsed so the strict schema accepts the
 *   payload, and no component reads it.
 */
export const reportFailureSchema = z
  .object({
    section: z.string(),
    code: z.string().min(1),
    detail: z.string().nullable(),
  })
  .strict();
export type ReportFailure = z.infer<typeof reportFailureSchema>;

/**
 * The report state as returned by POST (202) and GET (200).
 *
 * `revision` is required, not optional: a report without it cannot be compared with the profile's current revision,
 * and "cannot tell regenerate from up to date" is exactly gap 4. `downloadExpiresAt` is the EFFECTIVE expiry (the
 * earlier of the issue window and the report's own lifetime), so a client that checks it agrees with a server that
 * enforces it.
 */
export const reportResponseSchema = z
  .object({
    reportId: z.string().uuid(),
    profileId: z.string().uuid(),
    variant: reportVariantSchema,
    sections: z.array(reportSectionSchema).min(1),
    status: reportStatusSchema,
    revision: z.number().int().nonnegative(),
    requestedAtUtc: z.string().min(1),
    completedAtUtc: z.string().min(1).nullable(),
    downloadUrl: z.string().min(1).nullable(),
    downloadExpiresAtUtc: z.string().min(1).nullable(),
    failures: z.array(reportFailureSchema),
  })
  .strict();
export type ReportResponse = z.infer<typeof reportResponseSchema>;

/**
 * The report request body. `sections` is non-empty and drawn from the one const list, so an empty selection is a
 * caller error rather than a request for "everything" — defaulting it would make a mistake look deliberate.
 */
export const reportRequestSchema = z
  .object({
    variant: reportVariantSchema,
    sections: z.array(reportSectionSchema).min(1),
    locale: z.string().min(1).optional(),
  })
  .strict();
export type ReportRequest = z.infer<typeof reportRequestSchema>;

/**
 * The sections each variant renders, in server order (`KundaliReportSections.Short` / `.Detailed`). The request form
 * offers only these for the chosen variant, because the server answers 400 for any other.
 */
const REPORT_SECTIONS_BY_VARIANT: Record<ReportVariant, readonly ReportSection[]> = {
  short: ['overview', 'planets', 'dashas'],
  detailed: reportSectionValues,
};

export function reportSectionsForVariant(variant: ReportVariant): readonly ReportSection[] {
  return REPORT_SECTIONS_BY_VARIANT[variant];
}

/**
 * The lease expiry carried by a report's `downloadUrl` (`?expires=<unix seconds>`), or null when the URL carries none.
 *
 * The URL itself is the Star API's own route, rooted at the API (`/api/v1/kundali/...`). A browser cannot follow it
 * directly — the download needs the bearer token and goes through the gateway prefix — so the client calls its own
 * download endpoint with the lease taken from here. Taking the lease from the URL, not from `downloadExpiresAtUtc`,
 * keeps the value the server will check exactly the one it issued.
 */
export function reportDownloadLease(downloadUrl: string): number | null {
  let expires: string | null;
  try {
    expires = new URL(downloadUrl, 'https://lease.invalid').searchParams.get('expires');
  } catch {
    return null;
  }
  if (expires === null || !/^\d{1,12}$/.test(expires)) return null;
  return Number(expires);
}

/** Section ids the server publishes that this client does not know about — a real disagreement, not a formatting one. */
export function reportSectionsUnknownToClient(published: readonly string[]): readonly string[] {
  return published.filter((id) => !(reportSectionValues as readonly string[]).includes(id));
}

/** Section ids this client would send that the server does not publish. Both directions matter, for different reasons. */
export function reportSectionsNotPublishedByServer(published: readonly string[]): readonly ReportSection[] {
  return reportSectionValues.filter((id) => !published.includes(id));
}

/**
 * The render mapping for failure reasons: one catalog key per reason the client recognises.
 *
 * The `Record<ReportFailureReason, MessageKey>` annotation is the guard, not a convenience. Adding a reason to
 * `reportFailureReasonValues` fails compilation here until it has a key — which is the property this module exists to
 * provide: a new reason cannot surface as raw server text, because there is no code path from an unrendered code to the
 * screen.
 *
 * An UNRECOGNISED code (anything not in the union) maps to a fixed "unrecognised" key that also carries the original code
 * for support purposes. That is deliberate and mirrors api#132: absence of a name is a different fact from a name we
 * cannot show, and folding them together would repeat the defect the server just fixed.
 */
const REPORT_FAILURE_KEYS: Record<ReportFailureReason, ReportFailureMessageKey> = {
  'generation-failed': 'kundali.reports.failureReason.generation-failed',
  'source-stale': 'kundali.reports.failureReason.source-stale',
  'profile-deleted': 'kundali.reports.failureReason.profile-deleted',
  'renderer-unavailable': 'kundali.reports.failureReason.renderer-unavailable',
  'section-empty': 'kundali.reports.failureReason.section-empty',
  'section-unsupported': 'kundali.reports.failureReason.section-unsupported',
};

/** Message keys this module can return. Declared here so the module has no dependency on the catalog package. */
export type ReportFailureMessageKey =
  | 'kundali.reports.failureReason.generation-failed'
  | 'kundali.reports.failureReason.source-stale'
  | 'kundali.reports.failureReason.profile-deleted'
  | 'kundali.reports.failureReason.renderer-unavailable'
  | 'kundali.reports.failureReason.section-empty'
  | 'kundali.reports.failureReason.section-unsupported'
  | 'kundali.reports.failureReason.unrecognised';

/** Whether a wire reason is one the client has a sentence for. */
export function isRecognisedReportFailureReason(reason: string): reason is ReportFailureReason {
  return (reportFailureReasonValues as readonly string[]).includes(reason);
}

/**
 * A wire reason as a catalog key.
 *
 * Takes `string`, not `ReportFailureReason`, because the value comes off the wire: an unknown code must render as an
 * explicit "not recognised" sentence rather than crash the panel or print server prose. The exhaustive map above is what
 * guarantees every reason the union allows has a real key; this function only decides what to do with one it has never
 * seen.
 */
export function reportFailureReasonKey(reason: string): ReportFailureMessageKey {
  return isRecognisedReportFailureReason(reason)
    ? REPORT_FAILURE_KEYS[reason]
    : 'kundali.reports.failureReason.unrecognised';
}
