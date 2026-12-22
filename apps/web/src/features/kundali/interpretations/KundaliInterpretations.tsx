import { InterpretationsPanel } from './InterpretationsPanel';
import { useInterpretations } from './useInterpretations';

/** KUN-14 interpretations for one owned Astro Profile: each domain is requested and rendered on its own. */
export function KundaliInterpretations({
  profileId,
  profileName,
}: {
  profileId: string;
  profileName: string;
}) {
  const { requests, reload } = useInterpretations(profileId);
  return <InterpretationsPanel profileName={profileName} requests={requests} onRetry={reload} />;
}
