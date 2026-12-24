import { useTranslation } from '../../../shared/i18n/I18nProvider';
import { ComingSoonCard } from '../coming-soon/ComingSoonCard';

/** Written readings, until AI-powered predictions are available. */
export function KundaliInterpretations() {
  const { t } = useTranslation();
  return (
    <ComingSoonCard
      title={t('kundali.interpretations.title')}
      message={t('kundali.interpretations.comingSoon')}
    />
  );
}
