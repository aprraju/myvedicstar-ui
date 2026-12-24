import Ionicons from '@expo/vector-icons/Ionicons';
import type { VedicProfileSummary } from '@myvedicstar/contracts';
import type { MessageKey } from '@myvedicstar/localization';
import { useVedicProfiles } from '@myvedicstar/query-cache';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useRef } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import { useAuth } from '../../shared/auth';
import { AppText, Button, Card, Notice, Screen } from '../../shared/components';
import { useTranslation } from '../../shared/i18n';
import { useServices } from '../../shared/services';
import { useTheme } from '../../shared/theme';
import { SignInPrompt } from '../auth/SignInPrompt';

/** Saved Astro Profiles (birth details); each opens for editing. Same data as web. */
export function AstroProfilesScreen() {
  const { t } = useTranslation();
  const { user } = useAuth();
  return user ? (
    <ProfileList key={user.id} userId={user.id} />
  ) : (
    <SignInPrompt title={t('vedicProfiles.title')} />
  );
}

function ProfileList({ userId }: { userId: string }) {
  const { t } = useTranslation();
  const { api } = useServices();
  const theme = useTheme();
  const router = useRouter();
  const { summaries, listStatus, listError, reload } = useVedicProfiles(api, userId);

  // The hook loads on mount; coming back from the form reads the list again.
  const visited = useRef(false);
  useFocusEffect(
    useCallback(() => {
      if (visited.current) void reload();
      visited.current = true;
    }, [reload]),
  );

  const relationship = (summary: VedicProfileSummary) =>
    summary.relationship === 'Other' && summary.customRelationship
      ? summary.customRelationship
      : t(`vedicProfiles.relationship.${summary.relationship}` as MessageKey);

  return (
    <Screen>
      <AppText variant="secondary">{t('vedicProfiles.subtitle')}</AppText>
      {listStatus === 'loading' && <ActivityIndicator accessibilityLabel={t('vedicProfiles.list.loading')} />}
      {listStatus === 'error' && (
        <Card>
          <Notice tone="error">{t(`errors.${listError ?? 'unknown'}` as MessageKey)}</Notice>
          <Button variant="secondary" label={t('states.retry')} onPress={() => void reload()} />
        </Card>
      )}
      {listStatus === 'ready' && summaries.length === 0 && <Notice>{t('vedicProfiles.list.empty')}</Notice>}
      {summaries.map((summary) => (
        <Pressable
          key={summary.id}
          accessibilityRole="button"
          accessibilityLabel={`${summary.name}, ${relationship(summary)}`}
          onPress={() => router.push({ pathname: '/astro-profiles/[id]', params: { id: summary.id } })}
          style={({ pressed }) => ({ opacity: pressed ? 0.8 : 1 })}
        >
          <Card style={styles.row}>
            <Ionicons name="person-circle-outline" size={32} color={theme.colors.primary} />
            <View style={styles.text}>
              <AppText variant="heading">{summary.name}</AppText>
              <AppText variant="secondary">{relationship(summary)}</AppText>
            </View>
            <Ionicons name="chevron-forward" size={18} color={theme.colors.textSecondary} />
          </Card>
        </Pressable>
      ))}
      <Button
        icon="add"
        label={t('vedicProfiles.add')}
        onPress={() => router.push({ pathname: '/astro-profiles/[id]', params: { id: 'new' } })}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  text: { flex: 1, minWidth: 0 },
});
