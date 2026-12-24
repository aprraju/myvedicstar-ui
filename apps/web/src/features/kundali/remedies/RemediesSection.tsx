import { useTranslation } from '../../../shared/i18n/I18nProvider';
import { ComingSoonCard } from '../coming-soon/ComingSoonCard';

/** Remedies, until AI-based analysis is available. */
export function RemediesSection() {
  const { t } = useTranslation();
  return <ComingSoonCard title={t('kundali.remedies.title')} message={t('kundali.remedies.comingSoon')} />;
}
