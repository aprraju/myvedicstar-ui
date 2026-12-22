import type { VedicProfileSummary } from '@myvedicstar/contracts';

/**
 * The profile a Kundali opens on when the link names none: the caller's own ("Self") profile, else the first one the
 * server listed. Profiles carry no explicit primary flag, so "Self" is the primary profile.
 */
export function primaryProfile(summaries: readonly VedicProfileSummary[]): VedicProfileSummary | undefined {
  return summaries.find((row) => row.relationship === 'Self') ?? summaries[0];
}
