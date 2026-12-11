import { useStartSignIn } from '../../../shared/auth/useStartSignIn';
import { useTranslation } from '../../../shared/i18n/I18nProvider';
import styles from './Capabilities.module.css';
import { CapabilitiesPanel } from './CapabilitiesPanel';
import { capabilityFailureGuidance } from './capabilityFailureGuidance';
import { useCapabilities } from './useCapabilities';

/**
 * Loads and renders the capability boundary, without ever holding up the page.
 *
 * Account-independent by design: it takes no profile, so it can render before a profile is chosen and does not depend on
 * any other request. While loading it shows a quiet placeholder rather than a spinner that shifts the layout; on failure
 * it says the boundary could not be loaded and stops there.
 *
 * On failure it deliberately shows nothing about capabilities rather than a default set. A stale or invented boundary
 * would reintroduce exactly the drift this feature removes.
 *
 * The announcement lives in ONE region rendered outside every branch, carrying only its text. Each earlier structure
 * returned its own element per state, so loading -> error|ready unmounted one live region and mounted another. Each of
 * those was valid markup at every moment and still announced nothing: a screen reader has no reason to connect the
 * second node's text to the first node's disappearance. The visible copy, the failure explanation and the retry button
 * are siblings inside their own branches - the region above them is the only thing that survives the transition.
 */
export function CapabilitiesHost() {
  const { t } = useTranslation();
  const { status, capabilities, errorKind, reload } = useCapabilities();
  const signIn = useStartSignIn();
  const guidance = capabilityFailureGuidance(errorKind ?? 'unknown');

  // Three states, three announcements. A two-valued ternary over this state said "unavailable" on ready - and
  // because the region is permanent and polite, that false text mounted once on success and never changed, so the
  // last thing announced was wrong. Three branches, one per reachable status, mirroring the render below.
  // Keyed on status alone, not on `capabilities === null`: the hook returns status 'ready' with a still-null payload
  // for one render, so folding the null check into the announcement made 'ready' announce a failure.
  const announcement =
    status === 'loading'
      ? t('kundali.capabilities.loading')
      : status === 'error'
        ? // The announcement names the cause too. A single-region live region was the hard-won structure here; its
          // text varying per cause costs nothing and saves a screen-reader user from hearing "unavailable" for a
          // session problem they could have fixed by signing in.
          t(capabilityFailureGuidance(errorKind ?? 'unknown').message)
        : t('kundali.capabilities.ready');

  return (
    <>
      {/* One region for the whole lifecycle. Mounted from first render and never replaced - only its text changes. */}
      <div
        role="status"
        aria-live="polite"
        className="visually-hidden"
        data-testid="capabilities-announcement"
      >
        {announcement}
      </div>

      {status === 'loading' ? (
        // The visible copy is aria-hidden: the region above already carries this exact sentence, and a duplicate inside
        // a live region would be announced twice.
        <p className={styles.loading} data-testid="capabilities-loading" aria-hidden="true">
          {t('kundali.capabilities.loading')}
        </p>
      ) : status === 'error' || capabilities === null ? (
        // One action per cause, and the auth case gets a different one, not a disabled retry: a retry against a missing
        // or expired token repeats the same request for the same answer. The cause is already computed by the hook; this
        // is the first place it is used.
        <div className={styles.failure} data-testid="capabilities-failure" data-kind={errorKind ?? 'unknown'}>
          <p>{t(capabilityFailureGuidance(errorKind ?? 'unknown').message)}</p>
          {guidance.retryable ? (
            <button type="button" className={styles.retry} onClick={reload}>
              {t('kundali.capabilities.retry')}
            </button>
          ) : guidance.action === 'signIn' ? (
            <button type="button" className={styles.retry} onClick={() => void signIn.start('login')}>
              {t('kundali.capabilities.signInAgain')}
            </button>
          ) : null}
        </div>
      ) : (
        <CapabilitiesPanel capabilities={capabilities} />
      )}
    </>
  );
}
