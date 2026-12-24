import { sanitizeReturnPath } from '@myvedicstar/config';
import { type Href, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';

import { useAuth } from '../../shared/auth';
import { SignInCancelled, SignInFailed } from '../../shared/auth/auth-client';
import { AppText, Button, Notice, Screen } from '../../shared/components';
import { useTranslation } from '../../shared/i18n';

/**
 * Login / Register. Opens the identity provider's page (system browser) at once, as the web app does: email, Google and
 * any other option are chosen there, so this screen has none of its own. It is seen only while the browser opens, and
 * when sign-in was cancelled or failed.
 */
export function AuthScreen({ intent }: { intent: 'login' | 'register' }) {
  const { t } = useTranslation();
  const router = useRouter();
  const params = useLocalSearchParams<{ returnTo?: string }>();
  const returnTo = sanitizeReturnPath(params.returnTo, '/');
  const { enabled, isAuthenticated, loading, signIn } = useAuth();
  const [failure, setFailure] = useState<string | null>(null);
  const started = useRef(false);

  useEffect(() => {
    if (isAuthenticated) router.replace(returnTo as Href);
  }, [isAuthenticated, returnTo, router]);

  const start = useCallback(async () => {
    setFailure(null);
    try {
      await signIn({ intent });
    } catch (error) {
      if (error instanceof SignInCancelled) return setFailure(t('auth.signInCancelled'));
      // A code, not a sentence: what support or the Entra admin needs to find the cause.
      const reason = error instanceof SignInFailed ? ` (${error.reason})` : '';
      setFailure(`${t('auth.signInFailed')}${reason}`);
    }
  }, [intent, signIn, t]);

  useEffect(() => {
    // Once per visit: a cancelled or failed sign-in waits for "Try again" instead of reopening the browser.
    if (!enabled || loading || isAuthenticated || started.current) return;
    started.current = true;
    void start();
  }, [enabled, loading, isAuthenticated, start]);

  return (
    <Screen>
      {!enabled ? (
        <Notice>{t('auth.notConfigured')}</Notice>
      ) : failure ? (
        <>
          <Notice tone="error">{failure}</Notice>
          <Button label={t('states.retry')} onPress={() => void start()} />
        </>
      ) : (
        <AppText variant="secondary" accessibilityLiveRegion="polite">
          {t('auth.redirecting')}
        </AppText>
      )}
    </Screen>
  );
}
