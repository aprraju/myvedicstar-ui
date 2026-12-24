import Ionicons from '@expo/vector-icons/Ionicons';
import type { VedicProfileSummary } from '@myvedicstar/contracts';
import {
  type MobileTabId,
  mobileTabIds,
  type MobileViewId,
  MORE_VIEW,
  tabletMoreViews,
  tabOfTabletView,
  VIEW_OF_TAB,
} from '@myvedicstar/kundali-model/mobile-tabs';
import { primaryProfile } from '@myvedicstar/kundali-model/primary-profile';
import { kundaliViewIds, resolveView } from '@myvedicstar/kundali-model/views';
import type { MessageKey } from '@myvedicstar/localization';
import { useVedicProfiles } from '@myvedicstar/query-cache';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef } from 'react';
import { ActivityIndicator, Pressable, type ScrollView, StyleSheet, View } from 'react-native';

import { useAuth } from '../../shared/auth';
import { AppText, Button, Card, ChoiceChips, Notice, Screen } from '../../shared/components';
import { useTranslation } from '../../shared/i18n';
import { useServices } from '../../shared/services';
import { useTheme, weight } from '../../shared/theme';
import { SignInPrompt } from '../auth/SignInPrompt';
import { SectionCard } from './kit';
import { ChartsView, DivisionalView } from './views/ChartsViews';
import { DashasView } from './views/DashasView';
import { BasicView } from './views/DetailsViews';
import { JaiminiView } from './views/JaiminiView';
import { KpView } from './views/KpView';
import { Glance, OverviewView } from './views/OverviewView';
import { PlanetsView } from './views/PlanetsView';
import { ReportsView } from './views/ReportsView';
import { AshtakavargaView, StrengthView } from './views/StrengthViews';
import { TransitsView } from './views/TransitsView';
import { YogasView } from './views/YogasView';

/** The birth chart of a saved Astro Profile: the same pages as web, under five tabs. */
export function KundaliScreen() {
  const { t } = useTranslation();
  const { user } = useAuth();
  return user ? <Kundali key={user.id} userId={user.id} /> : <SignInPrompt title={t('kundali.title')} />;
}

function Kundali({ userId }: { userId: string }) {
  const { t } = useTranslation();
  const { api } = useServices();
  const router = useRouter();
  const params = useLocalSearchParams<{ profile?: string; view?: string }>();
  const { summaries, listStatus, listError, reload } = useVedicProfiles(api, userId);
  const scroll = useRef<ScrollView>(null);

  // The hook loads on mount; coming back from the profile form reads the list again.
  const visited = useRef(false);
  useFocusEffect(
    useCallback(() => {
      if (visited.current) void reload();
      visited.current = true;
    }, [reload]),
  );

  const view: MobileViewId =
    params.view === MORE_VIEW ? MORE_VIEW : resolveView(params.view ?? null, kundaliViewIds);
  const profile = summaries.find((row) => row.id === params.profile) ?? primaryProfile(summaries);
  const open = (next: MobileViewId) => router.setParams({ view: next });
  useEffect(() => scroll.current?.scrollTo({ y: 0, animated: false }), [view, profile?.id]);

  return (
    <Screen wide scrollRef={scroll}>
      {listStatus === 'loading' && !profile && (
        <ActivityIndicator accessibilityLabel={t('vedicProfiles.list.loading')} />
      )}
      {listStatus === 'error' && (
        <Card>
          <Notice tone="error">{t(`errors.${listError ?? 'unknown'}` as MessageKey)}</Notice>
          <Button variant="secondary" label={t('states.retry')} onPress={() => void reload()} />
        </Card>
      )}
      {listStatus === 'ready' && !profile && (
        <Card>
          <AppText>{t('vedicProfiles.list.empty')}</AppText>
          <Button
            icon="add"
            label={t('vedicProfiles.add')}
            onPress={() => router.push({ pathname: '/astro-profiles/[id]', params: { id: 'new' } })}
          />
        </Card>
      )}
      {profile && (
        <>
          {summaries.length > 1 ? (
            <ChoiceChips
              label={t('vedicProfiles.title')}
              value={profile.id}
              options={summaries.map((row) => ({ value: row.id, label: row.name }))}
              onChange={(id) => router.setParams({ profile: id })}
            />
          ) : (
            <AppText variant="title">{profile.name}</AppText>
          )}
          <Tabs active={tabOfTabletView(view)} onOpen={open} />
          {(view === 'overview' || view === 'basic') && (
            <Glance key={`g-${profile.id}`} profileId={profile.id} />
          )}
          {tabOfTabletView(view) === 'more' && view !== MORE_VIEW && (
            <View style={styles.back}>
              <Button
                variant="ghost"
                icon="chevron-back"
                label={t('kundali.mobile.tabs.more')}
                onPress={() => open(MORE_VIEW)}
              />
            </View>
          )}
          <ViewContent key={`${profile.id}-${view}`} view={view} profile={profile} onOpen={open} />
        </>
      )}
    </Screen>
  );
}

function ViewContent({
  view,
  profile,
  onOpen,
}: {
  view: MobileViewId;
  profile: VedicProfileSummary;
  onOpen: (view: MobileViewId) => void;
}) {
  const { t } = useTranslation();
  const { id } = profile;
  switch (view) {
    case MORE_VIEW:
      return <MoreList onOpen={onOpen} />;
    case 'overview':
      return <OverviewView profileId={id} onOpenDashas={() => onOpen('dashas')} />;
    case 'basic':
      return <BasicView profileId={id} />;
    case 'dashas':
      return <DashasView profileId={id} />;
    case 'divisional':
      return <DivisionalView profileId={id} />;
    case 'charts':
      return <ChartsView profileId={id} />;
    case 'planets':
      return <PlanetsView profileId={id} />;
    case 'strength':
      return <StrengthView profileId={id} />;
    case 'ashtakavarga':
      return <AshtakavargaView profileId={id} />;
    case 'transits':
      return <TransitsView profileId={id} />;
    case 'kp':
      return <KpView profileId={id} />;
    case 'jaimini':
      return <JaiminiView profileId={id} />;
    case 'yogas':
      return <YogasView profileId={id} />;
    case 'readings':
      return (
        <SectionCard tone="readings" title={t('kundali.interpretations.title')}>
          <AppText>{t('kundali.interpretations.comingSoon')}</AppText>
        </SectionCard>
      );
    case 'reports':
      return <ReportsView profileId={id} profileName={profile.name} profileRevision={profile.revision} />;
  }
}

const TAB_ICONS: Record<MobileTabId, React.ComponentProps<typeof Ionicons>['name']> = {
  chart: 'grid-outline',
  basic: 'person-outline',
  dasha: 'time-outline',
  divisional: 'apps-outline',
  more: 'ellipsis-horizontal',
};

function Tabs({ active, onOpen }: { active: MobileTabId; onOpen: (view: MobileViewId) => void }) {
  const { t } = useTranslation();
  const theme = useTheme();
  return (
    <View
      accessibilityRole="tablist"
      accessibilityLabel={t('kundali.mobile.tabs.label')}
      style={[
        styles.tabs,
        {
          backgroundColor: theme.colors.surfaceElevated,
          borderColor: theme.colors.border,
          borderRadius: theme.radius.lg,
        },
      ]}
    >
      {mobileTabIds.map((tab) => {
        const selected = tab === active;
        const color = selected ? theme.colors.primary : theme.colors.textSecondary;
        return (
          <Pressable
            key={tab}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            accessibilityLabel={t(`kundali.mobile.tabs.${tab}`)}
            onPress={() => onOpen(VIEW_OF_TAB[tab])}
            style={[
              styles.tab,
              {
                minHeight: theme.touchTarget.minimum,
                borderBottomColor: selected ? theme.colors.primary : 'transparent',
              },
            ]}
          >
            <Ionicons name={TAB_ICONS[tab]} size={20} color={color} />
            <AppText
              numberOfLines={1}
              adjustsFontSizeToFit
              style={{ color, fontSize: theme.fontSize.xs, fontWeight: weight(selected ? 700 : 500) }}
            >
              {t(`kundali.mobile.tabs.${tab}`)}
            </AppText>
          </Pressable>
        );
      })}
    </View>
  );
}

function MoreList({ onOpen }: { onOpen: (view: MobileViewId) => void }) {
  const { t } = useTranslation();
  const theme = useTheme();
  return (
    <Card>
      {tabletMoreViews.map((view) => (
        <Pressable
          key={view}
          accessibilityRole="button"
          accessibilityLabel={t(`kundali.nav.view.${view}`)}
          onPress={() => onOpen(view)}
          style={({ pressed }) => [
            styles.item,
            {
              minHeight: theme.touchTarget.minimum,
              borderColor: theme.colors.border,
              opacity: pressed ? 0.7 : 1,
            },
          ]}
        >
          <AppText style={styles.itemText}>{t(`kundali.nav.view.${view}`)}</AppText>
          <Ionicons name="chevron-forward" size={18} color={theme.colors.textSecondary} />
        </Pressable>
      ))}
    </Card>
  );
}

const styles = StyleSheet.create({
  tabs: { flexDirection: 'row', borderWidth: 1, overflow: 'hidden' },
  // Sized by its label first, so a longer one is not cut short on small phones.
  tab: {
    flexGrow: 1,
    flexShrink: 1,
    minWidth: 0,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    paddingVertical: 8,
    paddingHorizontal: 2,
    borderBottomWidth: 3,
  },
  back: { alignSelf: 'flex-start' },
  item: { flexDirection: 'row', alignItems: 'center', gap: 8, borderBottomWidth: StyleSheet.hairlineWidth },
  itemText: { flex: 1 },
});
