import { useTranslation } from '../../../shared/i18n/I18nProvider';
import { AssessmentHost } from '../assessment/AssessmentHost';
import { JaiminiSection, UpagrahasSection } from './JaiminiSections';
import { useJaimini, useUpagrahas } from './useSpecialPoints';

/** Jaimini & special points: two sections that load and fail independently. */
export function JaiminiPage({ profileId }: { profileId: string }) {
  const { t } = useTranslation();
  const jaimini = useJaimini(profileId);
  const upagrahas = useUpagrahas(profileId);
  return (
    <>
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
