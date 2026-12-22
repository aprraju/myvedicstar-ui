import type { KarakaScheme } from '@myvedicstar/contracts';
import { useState } from 'react';

import { useTranslation } from '../../../shared/i18n/I18nProvider';
import { AssessmentHost } from '../assessment/AssessmentHost';
import { KundaliDetailsSections } from '../details/KundaliDetailsSections';
import { JaiminiSection, UpagrahasSection } from './JaiminiSections';
import { useJaimini, useUpagrahas } from './useSpecialPoints';

/**
 * Jaimini & special points: the Karakas section, then the Jaimini points and the upagrahas, each loading and failing on
 * its own. The karaka scheme is held here and given to both the Karakas section and the Jaimini request, so the
 * Atmakaraka behind the Karakamsa is always the one the Karakas table shows.
 */
export function JaiminiPage({ profileId }: { profileId: string }) {
  const { t } = useTranslation();
  const [scheme, setScheme] = useState<KarakaScheme>('bphs-7');
  const jaimini = useJaimini(profileId, scheme);
  const upagrahas = useUpagrahas(profileId);
  return (
    <>
      <KundaliDetailsSections
        profileId={profileId}
        only={['karakas']}
        karakaScheme={scheme}
        onKarakaSchemeChange={setScheme}
      />
      <AssessmentHost
        title={t('kundali.jaimini.title')}
        status={jaimini.status}
        data={jaimini.section}
        errorKind={jaimini.errorKind}
        reload={jaimini.reload}
      >
        {(data) => <JaiminiSection section={data} />}
      </AssessmentHost>
      <AssessmentHost
        title={t('kundali.upagrahas.title')}
        status={upagrahas.status}
        data={upagrahas.section}
        errorKind={upagrahas.errorKind}
        reload={upagrahas.reload}
      >
        {(data) => <UpagrahasSection section={data} />}
      </AssessmentHost>
    </>
  );
}
