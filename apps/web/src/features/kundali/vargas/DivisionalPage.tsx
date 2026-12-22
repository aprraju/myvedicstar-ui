import { useTranslation } from '../../../shared/i18n/I18nProvider';
import { AssessmentHost } from '../assessment/AssessmentHost';
import { useVargas } from './useVargas';
import { VargasSection } from './VargasSection';

/** The Divisional (Shodashvarga) Kundali page: one request for all sixteen vargas. */
export function DivisionalPage({ profileId }: { profileId: string }) {
  const { t } = useTranslation();
  const vargas = useVargas(profileId);
  return (
    <AssessmentHost
      title={t('kundali.vargas.title')}
      status={vargas.status}
      data={vargas.section}
      errorKind={vargas.errorKind}
      reload={vargas.reload}
    >
      {(data) => <VargasSection section={data} />}
    </AssessmentHost>
  );
}
