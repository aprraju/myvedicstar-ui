import { useRouter } from 'expo-router';

import { AppText, Button, Card, Screen } from '../../shared/components';
import { useTranslation } from '../../shared/i18n';

/** What a visitor sees on a screen that needs an account. */
export function SignInPrompt({ title }: { title: string }) {
  const { t } = useTranslation();
  const router = useRouter();
  return (
    <Screen>
      <AppText variant="title">{title}</AppText>
      <Card>
        <AppText>{t('auth.signInRequired')}</AppText>
        <Button label={t('auth.login')} onPress={() => router.push('/login')} />
      </Card>
    </Screen>
  );
}
