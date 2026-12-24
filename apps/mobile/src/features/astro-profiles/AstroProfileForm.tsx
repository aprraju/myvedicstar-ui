import { isApiError } from '@myvedicstar/api-client';
import type { VedicProfile } from '@myvedicstar/contracts';
import { deviceTimeZone } from '@myvedicstar/date-time';
import {
  accountDisplayName,
  EMPTY_DRAFT,
  GENDER_LABEL_KEYS,
  GENDER_VALUES,
  isDraftComplete,
  type ProfileDraft,
  RELATIONSHIP_VALUES,
  toDraft,
  toReplaceRequest,
  toRequest,
} from '@myvedicstar/domain-models';
import type { MessageKey } from '@myvedicstar/localization';
import { useLoginUserInfo, useVedicProfiles, type VedicProfilesState } from '@myvedicstar/query-cache';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { useAuth } from '../../shared/auth';
import {
  AppText,
  Button,
  Card,
  ChoiceChips,
  Notice,
  Screen,
  Sheet,
  TextField,
} from '../../shared/components';
import { errorMessageKey } from '../../shared/errors';
import { useTranslation } from '../../shared/i18n';
import { useServices } from '../../shared/services';
import { SignInPrompt } from '../auth/SignInPrompt';
import { LocationSearch } from '../location/LocationSheet';
import { BirthDateField, BirthTimeField } from './BirthFields';

/** Add (`/astro-profiles/new`) or edit one Astro Profile. */
export function AstroProfileFormScreen() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const { id } = useLocalSearchParams<{ id: string }>();
  if (!user) return <SignInPrompt title={t('vedicProfiles.title')} />;
  return id === 'new' ? (
    <NewProfile key={user.id} userId={user.id} />
  ) : (
    <ExistingProfile key={`${user.id}-${id}`} userId={user.id} id={id} />
  );
}

function NewProfile({ userId }: { userId: string }) {
  const { api } = useServices();
  const profiles = useVedicProfiles(api, userId);
  const userInfo = useLoginUserInfo(userId);
  if (profiles.listStatus === 'loading') return <Loading />;
  // Only the very first profile belongs to the account owner, so only that one borrows the login name.
  const first = profiles.listStatus === 'ready' && profiles.summaries.length === 0;
  const name = first ? accountDisplayName(userInfo?.firstName, userInfo?.lastName) : '';
  return <ProfileForm initial={{ ...EMPTY_DRAFT, name }} profiles={profiles} onReload={() => undefined} />;
}

function ExistingProfile({ userId, id }: { userId: string; id: string }) {
  const { t } = useTranslation();
  const { api } = useServices();
  const profiles = useVedicProfiles(api, userId);
  // Read directly rather than through the query cache: birth details are never kept longer than this screen.
  const [state, setState] = useState<{ profile?: VedicProfile; error?: unknown }>({});
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    api.vedicProfiles
      .get(id, { signal: controller.signal })
      .then((profile) => setState({ profile }))
      .catch((error: unknown) => {
        if (!controller.signal.aborted) setState({ error });
      });
    return () => controller.abort();
  }, [api, id, attempt]);

  if (state.profile)
    return (
      <ProfileForm
        key={state.profile.revision}
        initial={toDraft(state.profile)}
        saved={state.profile}
        profiles={profiles}
        onReload={(profile) => setState({ profile })}
      />
    );
  if (!state.error) return <Loading />;
  return (
    <Screen>
      <Notice tone="error">{t(errorMessageKey(state.error))}</Notice>
      {!(isApiError(state.error) && state.error.kind === 'notFound') && (
        <Button
          label={t('states.retry')}
          onPress={() => {
            setState({});
            setAttempt((n) => n + 1);
          }}
        />
      )}
    </Screen>
  );
}

function ProfileForm({
  initial,
  saved,
  profiles,
  onReload,
}: {
  initial: ProfileDraft;
  /** The stored profile when editing; its revision guards against overwriting someone else's change. */
  saved?: VedicProfile;
  profiles: VedicProfilesState;
  onReload: (latest: VedicProfile) => void;
}) {
  const { t } = useTranslation();
  const router = useRouter();
  const [draft, setDraft] = useState(initial);
  const [choosingPlace, setChoosingPlace] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const { mutation } = profiles;
  const { queryClient } = useServices();
  const busy = mutation.status === 'saving';
  const set = <K extends keyof ProfileDraft>(key: K, value: ProfileDraft[K]) =>
    setDraft((current) => ({ ...current, [key]: value }));
  const complete =
    isDraftComplete(draft) && (draft.relationship !== 'Other' || draft.customRelationship.trim() !== '');
  const leave = () => (router.canGoBack() ? router.back() : router.replace('/astro-profiles'));

  /** Charts are calculated from these details, so none kept from before may be shown again. */
  const forgetKundalis = () => queryClient.removeQueries({ queryKey: ['kundali'] });

  const save = async () => {
    const result = saved
      ? await profiles.update(saved.id, toReplaceRequest(draft, saved.revision))
      : await profiles.create(toRequest(draft));
    if (!result) return;
    forgetKundalis();
    leave();
  };
  const remove = async () => {
    if (!saved || !(await profiles.remove(saved.id))) return;
    forgetKundalis();
    leave();
  };

  return (
    <Screen>
      <Card>
        <TextField
          label={t('vedicProfiles.form.name')}
          value={draft.name}
          maxLength={256}
          autoCapitalize="words"
          onChangeText={(name) => set('name', name)}
        />
        <BirthDateField
          value={draft.birthDate}
          timeZone={draft.birthLocation?.timeZone ?? deviceTimeZone()}
          onChange={(birthDate) => set('birthDate', birthDate)}
        />
        <BirthTimeField value={draft.birthTime} onChange={(birthTime) => set('birthTime', birthTime)} />
        <View style={styles.field}>
          <AppText variant="label">{t('vedicProfiles.form.birthLocation')}</AppText>
          {draft.birthLocation && (
            <AppText>{draft.birthLocation.fullName ?? draft.birthLocation.label}</AppText>
          )}
          <Button
            variant="secondary"
            icon="location-outline"
            label={t(
              draft.birthLocation ? 'vedicProfiles.form.changeLocation' : 'vedicProfiles.form.chooseLocation',
            )}
            onPress={() => setChoosingPlace(true)}
          />
        </View>
      </Card>
      <Card>
        <AppText variant="label">{t('vedicProfiles.form.gender')}</AppText>
        <ChoiceChips
          label={t('vedicProfiles.form.gender')}
          value={draft.gender}
          options={GENDER_VALUES.map((value) => ({ value, label: t(GENDER_LABEL_KEYS[value]) }))}
          onChange={(gender) => set('gender', gender)}
        />
        <AppText variant="label">{t('vedicProfiles.form.relationship')}</AppText>
        <ChoiceChips
          label={t('vedicProfiles.form.relationship')}
          value={draft.relationship}
          options={RELATIONSHIP_VALUES.map((value) => ({
            value,
            label: t(`vedicProfiles.relationship.${value}`),
          }))}
          onChange={(relationship) => set('relationship', relationship)}
        />
        {draft.relationship === 'Other' && (
          <TextField
            label={t('vedicProfiles.form.customRelationship')}
            value={draft.customRelationship}
            maxLength={256}
            onChangeText={(text) => set('customRelationship', text)}
          />
        )}
        <TextField
          label={t('vedicProfiles.form.occupation')}
          value={draft.occupation}
          maxLength={256}
          onChangeText={(occupation) => set('occupation', occupation)}
        />
      </Card>

      {mutation.status === 'error' && (
        <Notice tone="error">{t(`errors.${mutation.kind}` as MessageKey)}</Notice>
      )}
      {mutation.status === 'conflict' && (
        <>
          <Notice tone="error">{t('errors.conflict')}</Notice>
          <Button
            variant="secondary"
            label={t('vedicProfiles.conflictRefresh')}
            onPress={() => {
              profiles.clearMutation();
              onReload(mutation.profile);
            }}
          />
        </>
      )}
      <Button
        label={t(busy ? 'vedicProfiles.saving' : 'vedicProfiles.save')}
        loading={busy}
        disabled={!complete || mutation.status === 'conflict'}
        onPress={() => void save()}
      />
      <Button variant="secondary" label={t('vedicProfiles.cancel')} disabled={busy} onPress={leave} />

      {saved &&
        (confirmingDelete ? (
          <Card>
            <AppText accessibilityRole="alert">
              {t('vedicProfiles.confirmDelete', { name: saved.name })}
            </AppText>
            <Button
              icon="trash-outline"
              label={t('vedicProfiles.deleteNamed', { name: saved.name })}
              disabled={busy}
              onPress={() => void remove()}
            />
            <Button
              variant="secondary"
              label={t('vedicProfiles.cancel')}
              disabled={busy}
              onPress={() => setConfirmingDelete(false)}
            />
          </Card>
        ) : (
          <Button
            variant="ghost"
            icon="trash-outline"
            label={t('vedicProfiles.delete')}
            disabled={busy}
            onPress={() => setConfirmingDelete(true)}
          />
        ))}

      <Sheet
        visible={choosingPlace}
        title={t('vedicProfiles.form.birthLocation')}
        onClose={() => setChoosingPlace(false)}
      >
        {choosingPlace && (
          <LocationSearch
            onChoose={(location) => {
              set('birthLocation', location);
              setChoosingPlace(false);
            }}
          />
        )}
      </Sheet>
    </Screen>
  );
}

function Loading() {
  const { t } = useTranslation();
  return (
    <Screen>
      <ActivityIndicator accessibilityLabel={t('vedicProfiles.list.loading')} />
    </Screen>
  );
}

const styles = StyleSheet.create({ field: { gap: 8 } });
