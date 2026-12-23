import type { KarakaScheme } from '@myvedicstar/contracts';
import { useState } from 'react';

import { useTranslation } from '../../../shared/i18n/I18nProvider';
import { AssessmentHost } from '../assessment/AssessmentHost';
import styles from '../Kundali.module.css';
import { CardTone } from '../tone/CardTone';
import type { CardTone as CardToneName } from '../tone/cardTones';
import { AvakhadaSection } from './AvakhadaSection';
import { AvasthasSection } from './AvasthasSection';
import { BasicDetailsSection } from './BasicDetailsSection';
import { FriendshipSection } from './FriendshipSection';
import { KarakasSection } from './KarakasSection';
import { useDetailsSection } from './useDetailsSection';

export type DetailsSectionKey = 'basic' | 'avakhada' | 'friendship' | 'karakas' | 'avasthas';

function BasicHost({ profileId }: { profileId: string }) {
  const { t } = useTranslation();
  const state = useDetailsSection('basic', profileId, (api, id, signal) =>
    api.kundali.basicDetails(id, { signal }),
  );
  return (
    <AssessmentHost title={t('kundali.details.basic.title')} {...state}>
      {(data) => <BasicDetailsSection section={data} />}
    </AssessmentHost>
  );
}

function AvakhadaHost({ profileId }: { profileId: string }) {
  const { t } = useTranslation();
  const state = useDetailsSection('avakhada', profileId, (api, id, signal) =>
    api.kundali.avakhada(id, { signal }),
  );
  return (
    <AssessmentHost title={t('kundali.details.avakhada.title')} {...state}>
      {(data) => <AvakhadaSection section={data} />}
    </AssessmentHost>
  );
}

function FriendshipHost({ profileId }: { profileId: string }) {
  const { t } = useTranslation();
  const state = useDetailsSection('friendship', profileId, (api, id, signal) =>
    api.kundali.friendship(id, { signal }),
  );
  return (
    <AssessmentHost title={t('kundali.details.friendship.title')} {...state}>
      {(data) => <FriendshipSection section={data} />}
    </AssessmentHost>
  );
}

interface SchemeProps {
  /** When given, the karaka scheme is owned by the caller (so another section can follow it). */
  karakaScheme?: KarakaScheme | undefined;
  onKarakaSchemeChange?: ((scheme: KarakaScheme) => void) | undefined;
}

function KarakasHost({ profileId, karakaScheme, onKarakaSchemeChange }: { profileId: string } & SchemeProps) {
  const { t } = useTranslation();
  const [ownScheme, setOwnScheme] = useState<KarakaScheme>('bphs-7');
  const scheme = karakaScheme ?? ownScheme;
  const setScheme = onKarakaSchemeChange ?? setOwnScheme;
  const state = useDetailsSection(
    'karakas',
    profileId,
    (api, id, signal) => api.kundali.karakas(id, scheme, { signal }),
    scheme,
  );
  return (
    <AssessmentHost title={t('kundali.details.karakas.title')} {...state}>
      {(data) => <KarakasSection section={data} scheme={scheme} onSchemeChange={setScheme} />}
    </AssessmentHost>
  );
}

function AvasthasHost({ profileId }: { profileId: string }) {
  const { t } = useTranslation();
  const state = useDetailsSection('avasthas', profileId, (api, id, signal) =>
    api.kundali.avasthas(id, { signal }),
  );
  return (
    <AssessmentHost title={t('kundali.details.avasthas.title')} {...state}>
      {(data) => <AvasthasSection section={data} />}
    </AssessmentHost>
  );
}

/** Each details card's colour (tone/cardTones.ts). */
const DETAILS_TONE: Record<DetailsSectionKey, CardToneName> = {
  basic: 'details',
  avakhada: 'avakhada',
  friendship: 'friendship',
  karakas: 'jaimini',
  avasthas: 'avasthas',
};

const HOSTS: Record<DetailsSectionKey, (props: { profileId: string } & SchemeProps) => React.ReactNode> = {
  basic: BasicHost,
  avakhada: AvakhadaHost,
  friendship: FriendshipHost,
  karakas: KarakasHost,
  avasthas: AvasthasHost,
};

/**
 * The chart-details sections for one owned profile. Each loads on its own endpoint, so one failing or slow section
 * never blanks the others; `only` picks the sections a Kundali page shows, in the order given.
 */
export function KundaliDetailsSections({
  profileId,
  only,
  karakaScheme,
  onKarakaSchemeChange,
}: {
  profileId: string;
  only: DetailsSectionKey[];
} & SchemeProps) {
  return (
    <div className={styles.sections}>
      {only.map((key) => {
        const Host = HOSTS[key];
        return (
          <CardTone key={`${key}-${profileId}`} tone={DETAILS_TONE[key]}>
            <Host
              profileId={profileId}
              karakaScheme={karakaScheme}
              onKarakaSchemeChange={onKarakaSchemeChange}
            />
          </CardTone>
        );
      })}
    </div>
  );
}
