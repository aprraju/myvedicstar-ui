import { AppText, Button, Card } from '../../shared/components';
import { useTranslation } from '../../shared/i18n';
import { useLocationState } from './LocationProvider';

/** The selected location, opening the picker; asks for one when none is selected. */
export function LocationRow() {
  const { t } = useTranslation();
  const { location, openSheet } = useLocationState();
  if (location)
    return (
      <Button
        variant="secondary"
        icon="location-outline"
        label={location.label}
        accessibilityLabel={t('location.change', { location: location.label })}
        onPress={openSheet}
      />
    );
  return (
    <Card>
      <AppText variant="heading">{t('summary.chooseLocationTitle')}</AppText>
      <AppText variant="secondary">{t('summary.chooseLocationBody')}</AppText>
      <Button icon="search" label={t('location.choose')} onPress={openSheet} />
    </Card>
  );
}
