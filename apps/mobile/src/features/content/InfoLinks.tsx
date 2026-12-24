import { type Href, useRouter } from 'expo-router';

import { AppText, Button } from '../../shared/components';
import { useTranslation } from '../../shared/i18n';

/** Help, contact, company and legal pages: what the web footer links to. */
export function InfoLinks() {
  const { t } = useTranslation();
  const router = useRouter();
  const groups: { title: string; links: [string, Href][] }[] = [
    {
      title: t('footer.columns.help'),
      links: [
        [t('footer.links.helpFaq'), '/info/help'],
        [t('footer.links.contact'), '/contact'],
        [t('footer.actions.feedback'), '/contact?reason=feedback'],
        [t('footer.links.reportIssue'), '/contact?reason=technical'],
      ],
    },
    {
      title: t('footer.columns.company'),
      links: [
        [t('footer.links.about'), '/info/about'],
        [t('footer.links.howItWorks'), '/info/howItWorks'],
      ],
    },
    {
      title: t('footer.columns.legal'),
      links: [
        [t('footer.links.privacy'), '/info/privacy'],
        [t('footer.links.terms'), '/info/terms'],
        [t('footer.links.disclaimer'), '/info/disclaimer'],
        [t('footer.links.cookies'), '/info/cookies'],
        [t('footer.links.accessibility'), '/info/accessibility'],
      ],
    },
  ];
  return groups.map((group) => [
    <AppText key={group.title} variant="heading" accessibilityRole="header">
      {group.title}
    </AppText>,
    ...group.links.map(([label, href]) => (
      <Button key={label} label={label} variant="secondary" onPress={() => router.push(href)} />
    )),
  ]);
}
