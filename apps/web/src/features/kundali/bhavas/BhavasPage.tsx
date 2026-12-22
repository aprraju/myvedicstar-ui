import { useTranslation } from '../../../shared/i18n/I18nProvider';
import { AssessmentHost } from '../assessment/AssessmentHost';
import { BhavasSection } from './BhavasSection';
import { useBhavas } from './useBhavas';

/** Bhava Chalit with aspects on bhava madhya: its own request, so it loads independently of the charts above it. */
export function BhavasPage({ profileId }: { profileId: string }) {
  const { t } = useTranslation();
  const bhavas = useBhavas(profileId);
  return (
    <AssessmentHost
      title={t('kundali.bhavas.title')}
      status={bhavas.status}
      data={bhavas.section}
      errorKind={bhavas.errorKind}
      reload={bhavas.reload}
    >
      {(data) => <BhavasSection section={data} />}
    </AssessmentHost>
  );
}
